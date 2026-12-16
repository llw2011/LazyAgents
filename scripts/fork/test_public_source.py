"""Offline tests for the public snapshot builder."""
from pathlib import Path
import runpy
import tarfile
import tempfile
import unittest
from unittest.mock import patch

source = runpy.run_path(str(Path(__file__).with_name("public-source.py")))


class PublicSource(unittest.TestCase):
    def test_unreviewed_files(self):
        for name in (".env", "apps/web/.env.local", ".data/key", ".git/config", "../file.ts",
                     "keys/sign.p8", "dir/ota-token", "dist/app.js", "secrets/secret.key",
                     "android/key.jks", "diagnostics/run.md", "docs/reports/build.md",
                     "profile.local.json", "subdir/.npmrc", "home/credentials.json", "logs/run.log"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                source["check_path"](name)
        for name in (".env.example", "apps/mobile/certs/ota.pem", "packages/setup/LICENSE"):
            source["check_path"](name)

    def test_content(self):
        for name, data in (
            ("src.ts", b"C:" + b"/Users/" + b"Administrator/secret"),
            ("k.txt", b"-----BEGIN " + b"PRIVATE KEY-----\n" + b"x" * 80),
            ("NOTICE", b"attribution removed"),
            ("package.json", b'{"private":false}'),
            ("apps/mobile/certs/ota.pem", b"PRIVATE KEY"),
        ):
            with self.subTest(name=name), self.assertRaises(ValueError):
                source["check_content"](name, data)

    def test_source_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "install.sh").write_bytes(b"example")
            (root / ".env").write_bytes(b"private")
            output = root / "source.tar.gz"
            source["export"](root, {"install.sh": (b"100755", b"")}, output)
            with tarfile.open(output) as archive:
                self.assertEqual(archive.getnames(), ["install.sh"])
                info = archive.getmember("install.sh")
                self.assertEqual((info.mode, info.uname, info.gname, info.mtime), (0o755, "", "", 0))
            with self.assertRaises(FileExistsError):
                source["export"](root, {}, output)

    def test_links_and_submodules(self):
        for meta in (b"120000 blob", b"160000 commit"):
            with patch.dict(source["stage"].__globals__, {"git": lambda *_: meta + b" id\tfile.ts\0"}):
                with self.assertRaisesRegex(ValueError, "links"):
                    source["stage"](None, "unused", False)


if __name__ == "__main__":
    unittest.main()
