"""Push private main first, sync a scanned public snapshot, then dispatch one reviewed release step."""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
import tempfile
import time

source = runpy.run_path(str(Path(__file__).with_name("public-source.py")))
git = source["git"]
ROOT = source["ROOT"]
PUBLIC = "llw2011/LazyAgents"
URL = f"https://github.com/{PUBLIC}.git"
TRACK = "refs/lazyagents/public-main"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def api(path):
    command = ["gh", "api", "--hostname", "github.com", path]
    try:
        return json.loads(subprocess.check_output(command))
    except subprocess.CalledProcessError:
        # Only retry idempotent reads. Never replay a dispatch or a push on a transport error.
        time.sleep(2)
        return json.loads(subprocess.check_output(command))


def remote_head(repo):
    return api(f"repos/{repo}/branches/main")["commit"]["sha"]


def repositories():
    check(api("user")["login"] == "llw2011", "Use the maintainer account")
    origin = git("remote", "get-url", "--push", "--all", "origin").decode().strip()
    match = re.fullmatch(r"(?:https://github\.com/|git@github\.com:)(llw2011/[\w.-]+?)\.git", origin)
    check(match, "Expected a single GitHub origin owned by llw2011")
    private = match[1]
    check(git("remote", "get-url", "origin").decode().strip() == origin, "Different origin push URL")
    check(git("ls-remote", "--get-url", URL).decode().strip() == URL, "Public URL rewritten")
    for name, hidden in ((private, True), (PUBLIC, False)):
        repo = api("repos/" + name)
        check(repo["full_name"] == name and repo["private"] is hidden and repo["default_branch"] == "main"
              and not repo["fork"] and repo["permissions"]["push"] and not repo["archived"],
              "Unexpected repository or permissions")
    return private


def filtered_tree(paths, index):
    # Reuse the exact blob IDs and executable bits checked by the scanner, never the checkout.
    env = dict(os.environ, GIT_INDEX_FILE=str(index))
    rows = b"".join(mode + b" " + oid + b"\t" + name.encode() + b"\0" for name, (mode, oid) in paths.items())
    subprocess.run(["git", "update-index", "--add", "-z", "--index-info"], input=rows, env=env, cwd=ROOT, check=True)
    return subprocess.check_output(["git", "write-tree"], cwd=ROOT, env=env).decode().strip()


def public_commit(tree, base, email):
    check(re.fullmatch(r"\d+\+llw2011@users\.noreply\.github\.com", email), "Invalid noreply identity")
    env = os.environ.copy()
    for role in ("AUTHOR", "COMMITTER"):
        env[f"GIT_{role}_NAME"] = "llw2011"
        env[f"GIT_{role}_EMAIL"] = email
    return subprocess.check_output(["git", "commit-tree", tree, "-p", base, "-m",
                                    "chore(source): sync reviewed LazyAgents source [skip ci]"],
                                   env=env, cwd=ROOT).decode().strip()


def push(remote, sha):
    git("-c", "http.followRedirects=false", "push", "--no-follow-tags", "--recurse-submodules=no",
        remote, sha + ":refs/heads/main")


def publish(private, head, expected):
    if not expected:
        expected = git("rev-parse", "--verify", TRACK).decode().strip()
    check(re.fullmatch("[a-f0-9]{40}", expected) and remote_head(PUBLIC) == expected,
          "Public main changed. Review and integrate it before syncing")
    git("fetch", "--no-tags", "--no-write-fetch-head", URL, expected)
    previous = remote_head(private)
    if previous != head:
        git("merge-base", "--is-ancestor", previous, head)
        push("origin", head)
    check(remote_head(private) == head, "Private push not confirmed")
    print("Verified private main. Checking committed source.", flush=True)
    parent = ROOT / ".data"
    check(not parent.is_symlink(), "Unexpected staging directory")
    parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=parent) as temp:
        folder = Path(temp) / "source"
        folder.mkdir()
        paths = source["stage"](folder, head, False)
        source["scan"](folder)
        tree = filtered_tree(paths, Path(temp) / "index")
    print(f"Checked {len(paths)} files. Public tree {tree}", flush=True)
    check(remote_head(private) == head and remote_head(PUBLIC) == expected, "A remote changed during checks")
    sha = expected
    if git("rev-parse", expected + "^{tree}").decode().strip() != tree:
        owner = api("users/llw2011")
        sha = public_commit(tree, expected, f"{owner['id']}+llw2011@users.noreply.github.com")
        push(URL, sha)
    check(remote_head(PUBLIC) == sha, "Confirm the public ref before retrying")
    git("update-ref", TRACK, sha)
    print("Public main", sha)


def signed_inputs(private, head, run_id, fields):
    if sys.flags.isolated:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
    from candidate import download, successful_run
    attempt = successful_run(private, "fork-sign.yml", run_id, head)
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "signed"
        download(private, run_id, f"signatures-{attempt}", folder, 65536)
        check({p.name for p in folder.iterdir()} == {"receipt.json", "native.sig", "macos.sig", "windows.sig", "authenticode.b64"},
              "Unexpected signing output")
        receipt = json.loads((folder / "receipt.json").read_bytes())
        check(all(receipt[k] == v for k, v in fields.items()), "Signature source mismatch")
        check(re.fullmatch("[1-9][0-9]*", receipt["candidate"]), "Unexpected candidate ID")
        fields["candidate"] = receipt["candidate"]
        for group in ("macos", "server"):
            sig = (folder / ("macos.sig" if group == "macos" else "native.sig")).read_text().strip()
            check(re.fullmatch("[A-Za-z0-9+/]{80,1024}={0,2}", sig), "Invalid signature encoding")
            fields[group] = sig
        windows = (folder / "windows.sig").read_text().strip()
        check(re.fullmatch("[A-Za-z0-9+/]{80,1024}={0,2}", windows), "Invalid signature encoding")
        fields["windows"] = windows
        # The Authenticode signature block travels as base64 text. The publisher attaches it to the unsigned installer.
        block = (folder / "authenticode.b64").read_text().strip()
        check(re.fullmatch("[A-Za-z0-9+/]{100,40000}={0,2}", block), "Invalid Authenticode signature encoding")
        fields["authenticode"] = block


def dispatch(private, head, args):
    check(remote_head(private) == head, "Publish the reviewed private commit first")
    if args.check_key:
        repo, workflow, fields = private, "fork-sign.yml", {"mode": "check"}
    else:
        public = remote_head(PUBLIC)
        check(git("rev-parse", "--verify", TRACK).decode().strip() == public, "Check public main before releasing")
        version = json.loads(git("show", head + ":apps/server/package.json"))["version"]
        check(args.version == version, "Pass the exact committed --version")
        fields = {"source": public, "version": version}
        if args.sign:
            check(re.fullmatch("[1-9][0-9]*", args.sign), "Expected a public candidate run ID")
            repo, workflow = private, "fork-sign.yml"
            fields.update(mode="sign", candidate=args.sign)
        elif args.publish:
            signed_inputs(private, head, args.publish, fields)
            repo, workflow = PUBLIC, "fork-publish.yml"
        else:
            repo, workflow = PUBLIC, "fork-release.yml"
    command = ["gh", "workflow", "run", workflow, "--repo", "github.com/" + repo, "--ref", "main"]
    for key, value in fields.items():
        command.extend(["-f", key + "=" + value])
    subprocess.run(command, check=True)


def main():
    os.umask(0o077)
    os.environ["GIT_NO_REPLACE_OBJECTS"] = "1"
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("source").add_argument("--base", help="Reviewed public main SHA on first sync")
    ota = commands.add_parser("ota")
    ota.add_argument("--version")
    action = ota.add_mutually_exclusive_group(required=True)
    action.add_argument("--check-key", action="store_true")
    action.add_argument("--build", action="store_true")
    action.add_argument("--sign", metavar="PUBLIC_BUILD_RUN_ID")
    action.add_argument("--publish", metavar="PRIVATE_SIGN_RUN_ID")
    args = parser.parse_args()
    check(not git("status", "--porcelain"), "Use a clean, reviewed checkout")
    head = git("rev-parse", "HEAD").decode().strip()
    private = repositories()
    if args.command == "source":
        publish(private, head, args.base)
    else:
        dispatch(private, head, args)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error) if type(error) is ValueError else type(error).__name__) from None
