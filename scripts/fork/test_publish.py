"""Offline tests for source sync and the untrusted artifact boundary."""
import hashlib
import sys
from io import BytesIO
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

if sys.flags.isolated:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
import candidate
import publish


class Publishing(unittest.TestCase):
    def test_private_first_and_stop_on_scan_error(self):
        base, head = "a" * 40, "b" * 40
        with tempfile.TemporaryDirectory() as tmp, patch.object(publish, "ROOT", Path(tmp)), \
                patch.object(publish, "git"), patch.object(publish, "push") as push, \
                patch.object(publish, "remote_head", side_effect=[base, "c" * 40, head]), \
                patch.dict(publish.source, stage=lambda *_: {}, scan=lambda *_: publish.check(False, "scan")):
            with self.assertRaisesRegex(ValueError, "scan"):
                publish.publish("private", head, base)
            push.assert_called_once_with("origin", head)

    def test_public_change_stops_both_pushes(self):
        with patch.object(publish, "remote_head", return_value="d" * 40), patch.object(publish, "push") as push:
            with self.assertRaisesRegex(ValueError, "Public main changed"):
                publish.publish("private", "b" * 40, "a" * 40)
            push.assert_not_called()

    def test_provenance(self):
        owner = {"login": "llw2011"}
        repo = {"full_name": publish.PUBLIC}
        run = dict(repository=repo, head_repository=repo, path=".github/workflows/fork-release.yml",
                   event="workflow_dispatch", head_branch="main", head_sha="a" * 40, actor=owner,
                   triggering_actor=owner, status="completed", conclusion="success", run_attempt=2)
        args = (publish.PUBLIC, "fork-release.yml", "123", "a" * 40)
        with patch.object(candidate, "api", return_value=run):
            self.assertEqual(candidate.successful_run(*args), 2)
        for key, value in (("head_sha", "b" * 40), ("path", "different"), ("head_branch", "other"),
                           ("conclusion", "failure"), ("event", "pull_request"), ("triggering_actor", {"login": "other"})):
            with self.subTest(key=key), patch.object(candidate, "api", return_value={**run, key: value}), \
                    self.assertRaises(ValueError):
                candidate.successful_run(*args)

    def test_artifact_integrity_and_paths(self):
        for name, valid in (("native.json", True), ("native.json", False), ("../native.json", True)):
            buf = BytesIO()
            with zipfile.ZipFile(buf, "w") as z:
                z.writestr(name, b"fixture")
            data = buf.getvalue()
            artifact = dict(id=1, name="candidate", expired=False, size_in_bytes=len(data),
                            digest="sha256:" + hashlib.sha256(data if valid else b"").hexdigest())
            with tempfile.TemporaryDirectory() as tmp, \
                    patch.object(candidate, "api", return_value=dict(total_count=1, artifacts=[artifact])), \
                    patch.object(candidate.subprocess, "run", lambda *a, stdout, **kw: stdout.write(data)):
                args = (publish.PUBLIC, "123", "candidate", Path(tmp) / "artifacts", 4096)
                if valid and name == "native.json":
                    candidate.download(*args)
                    self.assertEqual((args[3] / name).read_bytes(), b"fixture")
                else:
                    with self.assertRaises(ValueError):
                        candidate.download(*args)


    def test_signed_inputs_carry_windows_signature_and_authenticode_block(self):
        sig = "A" * 100
        block = "B" * 400
        names = {"receipt.json": '{"source": "s", "candidate": "7"}', "native.sig": sig, "macos.sig": sig,
                 "windows.sig": sig, "authenticode.b64": block}

        def fake(repo, run_id, name, dest, limit):
            self.assertLessEqual(16384, limit)
            dest.mkdir()
            for file, text in names.items():
                (dest / file).write_text(text)

        for override, ok in (({}, True), ({"authenticode.b64": "not base64!"}, False), ({"windows.sig": "x"}, False)):
            names_before = dict(names)
            names.update(override)
            fields = {"source": "s"}
            with patch.object(candidate, "successful_run", return_value=1), \
                    patch.object(candidate, "download", fake):
                if ok:
                    publish.signed_inputs("private", "h" * 40, "9", fields)
                    self.assertEqual((fields["windows"], fields["authenticode"]), (sig, block))
                else:
                    with self.assertRaises(ValueError):
                        publish.signed_inputs("private", "h" * 40, "9", fields)
            names.clear()
            names.update(names_before)


if __name__ == "__main__":
    unittest.main()
