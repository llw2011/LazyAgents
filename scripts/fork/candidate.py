"""Verify the reviewed tree and GitHub's candidate metadata before handling any signing material."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tempfile
import zipfile

from publish import PUBLIC, api, check, remote_head


def successful_run(repo, workflow, run_id, sha):
    check(re.fullmatch("[1-9][0-9]*", run_id), "Expected a run ID")
    run = api(f"repos/{repo}/actions/runs/{run_id}")
    check(run["repository"]["full_name"] == repo and run["head_repository"]["full_name"] == repo
          and run["path"] == ".github/workflows/" + workflow and run["event"] == "workflow_dispatch"
          and run["head_branch"] == "main" and run["head_sha"] == sha
          and run["actor"]["login"] == run["triggering_actor"]["login"] == "llw2011"
          and run["status"] == "completed" and run["conclusion"] == "success", "Unexpected workflow run")
    return run["run_attempt"]


def download(repo, run_id, name, dest, limit):
    prefix = f"repos/{repo}/actions"
    result = api(f"{prefix}/runs/{run_id}/artifacts?per_page=100")
    matches = [a for a in result["artifacts"] if a["name"] == name and not a["expired"]]
    check(result["total_count"] <= 100 and len(matches) == 1, "Missing or ambiguous artifact")
    artifact = matches[0]
    check(0 < artifact["size_in_bytes"] <= limit, "Unexpected artifact size")
    archive = dest.with_suffix(".zip")
    with archive.open("xb") as stream:
        subprocess.run(["gh", "api", "--hostname", "github.com", f"{prefix}/artifacts/{artifact['id']}/zip"],
                       stdout=stream, check=True)
    with archive.open("rb") as stream:
        check(artifact["digest"] == "sha256:" + hashlib.file_digest(stream, "sha256").hexdigest(),
              "Artifact digest mismatch")
    dest.mkdir()
    with zipfile.ZipFile(archive) as bundle:
        check(sum(f.file_size for f in bundle.infolist()) <= limit, "Unexpected uncompressed size")
        for entry in bundle.infolist():
            check(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]+", entry.filename) and not entry.is_dir()
                  and not stat.S_ISLNK(entry.external_attr >> 16), "Unsafe archive entry")
            with bundle.open(entry) as src, (dest / entry.filename).open("xb") as target:
                shutil.copyfileobj(src, target)
    return artifact["digest"]


def candidate():
    sha, version, run_id = (os.environ[key] for key in ("SOURCE", "VERSION", "CANDIDATE"))
    check(re.fullmatch(r"\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?", version)
          and version == json.loads(Path("apps/server/package.json").read_bytes())["version"], "Wrong version")
    check(re.fullmatch("[0-9a-f]{40}", sha) and remote_head(PUBLIC) == sha, "Public main changed")
    # Compare the entire public tree to the signer's own checkout, including the build workflow.
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp) / "index"))
        subprocess.run(["git", "read-tree", "HEAD"], env=env, check=True)
        subprocess.run(["git", "rm", "-qr", "--cached", "--ignore-unmatch", "--", "docs/reports"], env=env, check=True)
        tree = subprocess.check_output(["git", "write-tree"], env=env).decode().strip()
    check(tree == api(f"repos/{PUBLIC}/git/commits/{sha}")["tree"]["sha"],
          "Public source differs from the reviewed checkout")
    attempt = successful_run(PUBLIC, "fork-release.yml", run_id, sha)
    receipt = {"source": sha, "version": version, "candidate": run_id, "attempt": attempt}
    for group in ("server", "macos", "windows"):
        receipt[group] = download(PUBLIC, run_id, f"unsigned-{group}-{attempt}", Path(group), 1024**3)
        subprocess.run(["bun", "scripts/fork/release-assets.ts", f"unsigned-{group}", version, group], check=True)
    Path("receipt.json").write_text(json.dumps(receipt), encoding="utf-8")


if __name__ == "__main__":
    candidate()
