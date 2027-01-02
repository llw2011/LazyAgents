"""Check or export the committed source. No remotes, history or working-tree files."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
IMAGE = "ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f"
LEGAL = {"LICENSE", "NOTICE", "TRADEMARKS.md", "FORK.md", "packages/setup/LICENSE"}
PUBLIC_KEYS = {"apps/mobile/certs/ota.pem", "scripts/catalog/pictures-public.pem", "scripts/fork/fixtures/updater.pub"}
HIDDEN = {".claude", ".github", ".impeccable", ".storybook", ".dockerignore", ".editorconfig",
          ".gitattributes", ".gitignore", ".gitkeep", ".gitleaks.toml", ".paperclip.yaml"}
BLOCKED = {"node_modules", "dist", "target", "coverage", "diagnostics", "backups", "ota-token",
           "credentials.json", "auth.json", "google-services.json", "googleservice-info.plist",
           "id_rsa", "id_ed25519", "local.properties", "key.properties", "server.json"}
EXTENSIONS = set("""b64 css csv gradle heic html ico java jpg js json jsonl kt lock m material-symbols md mjs mp4 mts nsi
onnx ods patch plist png podspec py rs sh sig snap sql strings svg swift tflite tiff toml ts tsx ttf txt webmanifest
woff2 xcstrings xls xml yaml yml""".split())
LOCAL_PATH = re.compile(rb"(?i)(?:[a-z]:[\\/]+(?:users[\\/]+administrator|lazyagents)|/home/administrator|/mnt/[a-z]/lazyagents)[\\/]")
PRIVATE_KEY = re.compile(rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\s]{60,}")


def check_path(name):
    path = PurePosixPath(name)
    if (not name or path.is_absolute() or ".." in path.parts or path.as_posix() != name
            or re.search(r"[\\:\x00-\x1f\x7f]", name)):
        raise ValueError("unsafe path")
    if name == ".env.example" or name in PUBLIC_KEYS:
        return
    for part in path.parts:
        if part.lower() in BLOCKED or (part.startswith(".") and part not in HIDDEN):
            raise ValueError("private or generated file")
    if name.startswith("docs/reports/") or path.name.lower().endswith(".local.json"):
        raise ValueError("local report or config")
    if path.name in HIDDEN or path.name in {"LICENSE", "NOTICE", "Dockerfile"} or path.name.startswith(("LICENSE-", "LICENSE.")):
        return
    if path.suffix.lstrip(".") not in EXTENSIONS:
        raise ValueError("unreviewed file type")


def check_content(name, data):
    if LOCAL_PATH.search(data) or PRIVATE_KEY.search(data):
        raise ValueError("local path or private key")
    if name == "NOTICE" and b"Based on agentes.chat by AGENTESCHAT, LLC" not in data:
        raise ValueError("missing attribution")
    if name.endswith(".pem") and b"PRIVATE KEY" in data:
        raise ValueError("private key in a public certificate")
    if name == "package.json" or re.fullmatch(r"(apps|packages)/[^/]+/package.json", name):
        if json.loads(data).get("private") is not True:
            raise ValueError("workspace package is publishable")


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def stage(folder, tree, release):
    entries = git("ls-tree", "-rz", tree).split(b"\0")[:-1]
    paths = {}
    for entry in entries:
        meta, raw = entry.split(b"\t", 1)
        mode, kind, oid = meta.split()
        name = raw.decode("utf-8")
        if not release and name.startswith("docs/reports/"):
            continue
        if kind != b"blob" or mode not in (b"100644", b"100755"):
            raise ValueError("links and submodules cannot be exported")
        check_path(name)
        paths[name] = (mode, oid)
    if not LEGAL.issubset(paths):
        raise ValueError("missing legal files")
    # Read raw blobs so attributes, local filters and export substitutions cannot introduce metadata.
    with subprocess.Popen(["git", "cat-file", "--batch"], cwd=ROOT,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as blobs:
        for name, (mode, oid) in paths.items():
            blobs.stdin.write(oid + b"\n")
            blobs.stdin.flush()
            actual, kind, size = blobs.stdout.readline().split()
            data = blobs.stdout.read(int(size))
            if actual != oid or kind != b"blob" or len(data) != int(size) or blobs.stdout.read(1) != b"\n":
                raise ValueError("invalid Git blob")
            check_content(name, data)
            target = folder / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream:
                stream.write(data)
        blobs.stdin.close()
        if blobs.wait():
            raise ValueError("Git read failed")
    return paths


def scan(folder):
    if os.name == "nt":
        runner = ["wsl.exe", "--exec"]
        folder = subprocess.check_output([*runner, "wslpath", "-a", folder.as_posix()], text=True).strip()
        user = subprocess.check_output([*runner, "id", "-u"], text=True).strip()
    else:
        import shutil
        if not shutil.which("docker") and shutil.which("gitleaks"):
            subprocess.run(["gitleaks", "dir", "--no-banner", "--no-color", "--redact", "--config",
                            str(Path(folder) / ".gitleaks.toml"), "--exit-code", "1", str(folder)], check=True)
            return
        runner, user = [], f"{os.getuid()}:{os.getgid()}"
    subprocess.run([*runner, "docker", "run", "--rm", "--user", user,
                    "--network=none", "--read-only", "--cap-drop=ALL",
                    "--security-opt=no-new-privileges", "-e", "GOMAXPROCS=2", "-v", f"{folder}:/src:ro",
                    IMAGE, "dir", "--no-banner", "--no-color", "--redact", "--config",
                    "/src/.gitleaks.toml", "--exit-code", "1", "/src"], check=True)


def export(folder, paths, output):
    # Do not copy Git IDs, account names, local ownership, timestamps or extended attributes.
    with output.open("xb") as stream, tarfile.open(fileobj=stream, mode="w:gz") as archive:
        for name, (mode, _) in paths.items():
            info = tarfile.TarInfo(name)
            info.mode = 0o755 if mode == b"100755" else 0o644
            with (folder / name).open("rb") as blob:
                info.size = os.fstat(blob.fileno()).st_size
                archive.addfile(info, blob)


def main():
    os.umask(0o077)
    os.environ["GIT_NO_REPLACE_OBJECTS"] = "1"
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--export", action="store_true", help="write a new local source archive")
    group.add_argument("--release", action="store_true", help="also reject tracked private reports in public CI")
    args = parser.parse_args()
    tree = git("rev-parse", "HEAD^{tree}").decode().strip()
    if git("status", "--porcelain", "--untracked-files=normal"):
        raise ValueError("commit reviewed changes in a clean checkout first")
    parent = ROOT / ".data"
    if parent.is_symlink():
        raise ValueError("unexpected output directory")
    parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=parent) as temp:
        folder = Path(temp)
        paths = stage(folder, tree, args.release)
        scan(folder)
        print(f"Checked {len(paths)} files")
        if args.export:
            output = parent / "lazyagents-source.tar.gz"
            export(folder, paths, output)
            print(output)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        # Never print matched lines, file contents, local paths or scanner arguments.
        reason = str(error) if type(error) is ValueError else type(error).__name__
        raise SystemExit(f"Public source check failed: {reason}") from None
