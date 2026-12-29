"""Run with python3 -B test/verification/test_orca_archive.py."""

from io import BytesIO
import json
import os
from pathlib import Path
import stat
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import tracemalloc
import unittest
from unittest.mock import patch
import warnings
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_BZIP2, ZIP_DEFLATED, ZIP_STORED
import zlib


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import orca_archive as archive


VERSION = "1.9.0"
REPOSITORY = "https://github.com/kelvicthrust/agent-productivity-hq"
LEGACY_REPOSITORY = "https://github.com/kelvicthrust/orca-agent-hq"
MANIFEST = {
    "manifestVersion": 2, "pluginApi": 1, "execution": "trusted-worker",
    "id": "agent-productivity-hq", "name": "Agent HQ", "version": VERSION,
    "repository": LEGACY_REPOSITORY,
    "main": "universal.ts", "engines": {"orca": ">=1.4.316"}, "license": "MIT",
    "capabilities": [{"kind": "storage:own"}, {"kind": "secrets:own"},
                     {"kind": "workspace:read"}, {"kind": "agent:read"}],
    "contributes": {"panels": [{"id": "hq", "entry": "index.html", "ui": "html"}]},
}


def fixture():
    return {
        "orca-plugin.json": json.dumps(MANIFEST).encode(),
        "universal.ts": b'const version = "1.9.0";',
        "worker.ts": b'const VERSION = "1.9.0";\nconst TARGET = "";',
        "orca-request.ts": b"export {}", "orca-agents.ts": b"export {}",
        "README.md": b"# Agent HQ", "LICENSE": b"MIT", "index.html": b"<html>",
        "assets/index-A1_b.js": b"export {}", "assets/main.css": b"body {}",
        "host/bin/orca-host.js": b"export {}",
        "host/package.json": json.dumps({
            "name": "@kelvicthrust/orca-agent-productivity-hq", "version": VERSION,
            "private": True, "type": "module",
        }).encode(),
        "host/runtime/app/package.json": json.dumps({
            "name": "agent-productivity", "version": VERSION, "type": "module",
        }).encode(),
        "host/runtime/app/src/server/boot.js": b"export {}",
        "host/runtime/app/dist/client/index.html": b"<html>",
    }


def source_fixture():
    """The smallest complete source copy. Removing any one file must make it incomplete."""
    return {
        "source/index.html": b"<html>",
        "source/vite.config.ts": b"export default {}",
        "source/scripts/pack-orca-assets.ts": b"export {}",
        "source/scripts/third-party-notices.ts": b"export {}",
        "source/plugins/paseo-agent-productivity/shared/about.ts": b"export {}",
        "source/plugins/paseo-agent-productivity/shared/work-review-provider.ts": b"export {}",
        "source/plugins/paseo-agent-productivity/shared/report-contracts.ts": b"export {}",
        "source/package.json": json.dumps(
            {"name": "agent-productivity-hq", "version": VERSION}).encode(),
        "source/pnpm-lock.yaml": b"lockfileVersion: '9.0'",
        "source/pnpm-workspace.yaml": b"packages: []",
        "source/src/client/main.tsx": b"export {}",
        "source/src/shared/orca-request.ts": b"export {}",
    }


def png(width=1600, height=1000):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IEND", b"")


COVER = {"path": "images/hq.png", "alt": "Illustrated rooms with agent statuses"}
SCREENSHOT = {"path": "images/overview.png", "alt": "PRs, recorded tokens and sessions"}
MEDIA = {"cover": COVER, "screenshots": [SCREENSHOT]}


def listing_fixture(media=MEDIA):
    manifest = json.dumps({**MANIFEST, **media}).encode()
    return {**fixture(), "orca-plugin.json": manifest,
            "images/hq.png": png(), "images/overview.png": png()}


def release_fixture(version, repository, source=False):
    files = {**fixture(), **(source_fixture() if source else {})}
    files = {name: data.replace(VERSION.encode(), version.encode()) for name, data in files.items()}
    manifest = dict(MANIFEST, version=version, repository=repository)
    files["orca-plugin.json"] = json.dumps(manifest).encode()
    return files


def handmade_zip(files, method=lambda name: ZIP_STORED, level=None):
    """Write the release layout independently; the defaults are the earlier stored format."""
    buffer = BytesIO()
    with ZipFile(buffer, "w", allowZip64=False) as package:
        for name in sorted(files):
            entry = ZipInfo("Agent-HQ/" + name)
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            package.writestr(entry, files[name], method(name), level)
    return buffer.getvalue()


def data_offset(data, name):
    with ZipFile(BytesIO(data)) as package:
        entry = package.getinfo("Agent-HQ/" + name)
    return entry.header_offset + 30 + len(entry.filename)


def declare_sizes(data, name, compressed=None, uncompressed=None):
    """Falsify an entry's sizes in the central directory."""
    changed = bytearray(data)
    record = changed.rindex(("Agent-HQ/" + name).encode()) - 46
    for offset, size in ((20, compressed), (24, uncompressed)):
        if size is not None:
            struct.pack_into("<I", changed, record + offset, size)
    return bytes(changed)


def deflate(data):
    compressor = zlib.compressobj(9, zlib.DEFLATED, -15)
    return compressor.compress(data) + compressor.flush()


class OrcaArchive(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory(prefix="hq archive ")
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.source = self.root / "input"
        self.zip = self.root / "plugin.zip"
        self.out = self.root / "output"
        self.write(fixture())

    def write(self, files):
        for name, data in files.items():
            file = self.source / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(data)

    def unpacked(self):
        return {p.relative_to(self.out).as_posix(): p.read_bytes()
                for p in self.out.rglob("*") if p.is_file()}

    def test_cli_round_trip_and_reproducible_bytes(self):
        def run(*args):
            subprocess.run([sys.executable, "-B", archive.__file__, *args, VERSION],
                           check=True, umask=0o002)

        run("pack", self.source, self.zip)
        with ZipFile(self.zip) as package:
            self.assertEqual(package.namelist(), ["Agent-HQ/" + name for name in sorted(fixture())])
            for entry in package.infolist():
                self.assertEqual(entry.external_attr >> 16, stat.S_IFREG | 0o644)
                self.assertEqual(entry.compress_type, ZIP_DEFLATED)
                self.assertEqual(entry.date_time, (1980, 1, 1, 0, 0, 0))
        self.out.mkdir()
        run("unpack", self.zip, self.out)
        for entry in self.out.rglob("*"):
            self.assertFalse(entry.stat().st_mode & 0o022, entry.name)
        self.assertEqual(self.unpacked(), fixture())
        os.utime(self.out / "README.md", (1234567890, 1234567890))
        run("pack", self.out, self.root / "second.zip")
        self.assertEqual(self.zip.read_bytes(), (self.root / "second.zip").read_bytes())

    def test_compression_shrinks_archive(self):
        script = b"export const value = 'agent productivity';\n" * 10000
        (self.source / "assets/large.js").write_bytes(script)
        archive.pack(self.source, self.zip, VERSION)
        self.assertLess(self.zip.stat().st_size, len(script) // 10)
        archive.unpack(self.zip, self.out, VERSION)
        self.assertEqual((self.out / "assets/large.js").read_bytes(), script)

    def test_unpacks_earlier_stored_release(self):
        files = {name: data.replace(b"1.9.0", b"1.9.1") for name, data in fixture().items()}
        self.zip.write_bytes(handmade_zip(files))
        archive.unpack(self.zip, self.out, "1.9.1")
        self.assertEqual(self.unpacked(), files)

    def reject_pack(self, version=VERSION):
        with self.assertRaises((ValueError, OSError)):
            archive.pack(self.source, self.zip, version)
        self.assertFalse(self.zip.exists())

    def reject_unpack(self, version=VERSION):
        with self.assertRaises((ValueError, OSError, BadZipFile)):
            archive.unpack(self.zip, self.out, version)
        self.assertFalse(self.out.exists())

    def test_accepts_repository_and_source_allowed_for_the_release(self):
        for version, repository, source in (
            ("1.9.0", LEGACY_REPOSITORY, False),
            ("1.9.1", LEGACY_REPOSITORY, False),
            ("1.9.2", LEGACY_REPOSITORY, False),
            ("1.9.2", LEGACY_REPOSITORY, True),
            ("1.9.2", REPOSITORY, True),
            ("1.9.3", REPOSITORY, True),
            ("1.10.0", REPOSITORY, True),
            ("2.0.0", REPOSITORY, True),
        ):
            with self.subTest(version=version, repository=repository, source=source):
                files = release_fixture(version, repository, source)
                self.zip.write_bytes(archive.build_zip(files))
                self.out = self.root / f"{version}-{source}-{Path(repository).name}"
                archive.unpack(self.zip, self.out, version)
                self.assertEqual(self.unpacked(), files)

    def test_rejects_repository_or_missing_source_for_the_release(self):
        for version, repository, source in (
            ("1.8.9", LEGACY_REPOSITORY, True),
            ("1.9.3", LEGACY_REPOSITORY, True),
            ("1.10.0", LEGACY_REPOSITORY, True),
            ("2.0.0", LEGACY_REPOSITORY, True),
            ("1.8.9", REPOSITORY, True),
            ("1.9.0", REPOSITORY, True),
            ("1.9.1", REPOSITORY, True),
            ("1.9.2", REPOSITORY + ".git", True),
            ("1.9.2", REPOSITORY + "-fork", True),
            ("1.9.3", REPOSITORY, False),
            ("1.10.0", REPOSITORY, False),
            ("2.0.0", REPOSITORY, False),
        ):
            with self.subTest(version=version, repository=repository, source=source):
                files = release_fixture(version, repository, source)
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack(version)
        # A legacy label cannot smuggle in a newer package.
        self.zip.write_bytes(archive.build_zip(release_fixture("1.9.3", LEGACY_REPOSITORY, True)))
        self.reject_unpack("1.9.2")
        self.zip.unlink()
        self.write(release_fixture("1.9.3", LEGACY_REPOSITORY, True))
        self.reject_pack("1.9.3")

    def test_client_imports_from_paseo_ship_at_their_relative_paths(self):
        subprocess.run([
            "node", "--input-type=module", "-e",
            "import {copyOrcaSource} from './scripts/pack-orca-source.ts'; "
            "copyOrcaSource(process.argv[1])", str(self.source),
        ], cwd=ROOT, check=True)
        version = json.loads((ROOT / "package.json").read_text())["version"]
        self.write(release_fixture(version, REPOSITORY))
        archive.pack(self.source, self.zip, version)
        archive.unpack(self.zip, self.out, version)
        for module in ("about.ts", "work-review-provider.ts", "report-contracts.ts"):
            path = Path("plugins/paseo-agent-productivity/shared") / module
            self.assertEqual((self.out / "source" / path).read_bytes(), (ROOT / path).read_bytes())

    def test_source_round_trip(self):
        files = {
            **source_fixture(),
            "source/src/client/styles/app.css": b"body {}",
            "source/src/client/lib/api.ts": b"export {}",
            "source/src/shared/contracts/usage.ts": b"export {}",
        }
        self.write(files)
        archive.pack(self.source, self.zip, VERSION)
        archive.unpack(self.zip, self.out, VERSION)
        self.assertEqual(self.unpacked(), {**fixture(), **files})

    def test_rejects_unexpected_source(self):
        for name in (
            "source/.env", "source/.npmrc", "source/config.json", "source/README.md",
            "source/tsconfig.json", "source/scripts/pack-orca.ts", "source/src/index.ts",
            "source/src/server/main.ts", "source/src/client/.env.ts",
            "source/src/client/secrets.json", "source/src/client/node_modules/mod.ts",
            "source/src/shared/view.tsx", "host/source/index.html",
            "source/plugins/paseo-agent-productivity/shared/rpc.ts",
        ):
            with self.subTest(name=name):
                files = {**fixture(), **source_fixture(), name: b"export {}"}
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack()

    def test_source_layout_must_be_complete(self):
        complete = {**fixture(), **source_fixture()}
        for name in source_fixture():
            with self.subTest(missing=name):
                files = dict(complete)
                del files[name]
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack()
        for name, data in (
            ("source/package.json", b'{"name":"agent-productivity-hq","version":"1.9.1"}'),
            ("source/src/client/main.tsx", b""),
            ("source/src/client/main.tsx", b"// /Users/example/notes"),
        ):
            with self.subTest(name=name, data=data):
                self.zip.write_bytes(archive.build_zip({**complete, name: data}))
                self.reject_unpack()

    def test_source_build_excludes_credential_readers_and_chained_scripts(self):
        server = "host/runtime/app/src/server/"
        for name, data in [
            ("integrations/claudePlan/credentials.js", b"export {}"),
            ("integrations/claudePlan/usage.js", b"export {}"),
            ("integrations/claudeCapture/assets/claude-statusline.mjs", b"export {}"),
            ("integrations/claudeCapture/wrapper.js", b"export {}"),
            ("other.js", b"Claude Code-credentials"),
            ("other.js", b".credentials.json"),
            ("other.js", b"https://api.anthropic.com/api/oauth/usage"),
            ("other.js", b"spawn('/bin/sh', ['-c', command])"),
        ]:
            with self.subTest(name=name, data=data):
                files = {**fixture(), **source_fixture(), server + name: data}
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack()

    def test_exact_universal_identity(self):
        for version in ("1.9.0-rc.1", "v1.9.0", "01.9.0", "1.9.0\n", "1.9"):
            with self.subTest(version=version):
                (self.source / "orca-plugin.json").write_text(json.dumps(dict(MANIFEST, version=version)))
                self.reject_pack(version)
        for key, value in [
            ("name", "HQ"), ("id", "other"), ("publisher", "other"), ("publisher","kelvicthrust"),
            ("repository", MANIFEST["repository"] + ".git"), ("version", "1.9.1"),
            ("repository", None), ("repository", [MANIFEST["repository"]]),
            ("main", "worker.ts"), ("manifestVersion", 1), ("pluginApi", True),
            ("execution", "app"), ("engines", {"orca": "*"}), ("scope", "app"),
            ("capabilities", MANIFEST["capabilities"][:2]),
            ("capabilities", MANIFEST["capabilities"] + [{"kind": "agent:write"}]),
            ("capabilities", [{"kind": "storage:app"}]), ("contributes", {}),
        ]:
            with self.subTest(key=key):
                (self.source / "orca-plugin.json").write_text(json.dumps({**MANIFEST, key: value}))
                self.reject_pack()
        (self.source / "orca-plugin.json").write_bytes(
            b'{"id":"other",' + fixture()["orca-plugin.json"][1:])
        self.reject_pack()

    def test_bundled_terminal_keys(self):
        vendor = "host/runtime/app/vendor/paseo.js"
        archive.check_file(vendor, b"case`C-c`:return`\x03`;")
        archive.check_file(vendor, b'case "C-c": return "\x03";')
        with self.assertRaises(ValueError):
            archive.check_file("assets/client.js", b'return "\x03";')
        for data in [b"\x7fELF", b"unsafe\x00", b"\x03", b"\x7f", b"/Users/example"]:
            with self.assertRaises(ValueError):
                archive.check_file(vendor, data)

    def test_shared_package_checks(self):
        for name, data in [
            ("README.md", None), ("LICENSE", None), ("universal.ts", None),
            ("host/package.json", b'{"version":"1.9.1"}'), ("index.html", b""),
            ("worker.ts", b"__HQ_SSH_TARGET__"), ("worker.ts", b'const TARGET = "user@synthetic";'),
            ("universal.ts", b'const version = "1.8.0";'),
            ("extra.ts", b"const options = {scope: 'app'}"),
            ("assets/main.js", b"/Users/example/workspace/build"),
            ("assets/main.js", b"/private/var/folders/example/build"),
            ("assets/main.js", b"foo\x01bar"), ("assets/main.js", b"!<arch>\n"),
            ("assets/main.js", b"\x7fELF"), ("assets/main.js", b"PK\x03\x04fake"),
            ("assets/main.js", b"#!/bin/sh"), ("assets/main.js", b"bad\xff"),
            ("assets/font.woff2", b"not a font"), ("lib.node", b"native"),
            ("extra.zip", b"archive"), (".env", b"private"), ("node_modules/mod.js", b"export {}"),
            ("credentials.json", b"{}"), ("host/runtime/app/data.json", b"{}"),
            ("__MACOSX/notes.txt", b"metadata"), ("logs/debug.txt", b"local data"),
            ("extra.ts", b"x" * (1024 * 1024 + 1)),
        ]:
            with self.subTest(name=name, data=data and data[:30]):
                files = fixture()
                if data is None:
                    del files[name]
                else:
                    files[name] = data
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack()

    def test_listing_images_round_trip(self):
        files = listing_fixture()
        # The size limit is inclusive.
        files["images/hq.png"] += bytes(1024 * 1024 - len(png()))
        self.write(files)
        archive.pack(self.source, self.zip, VERSION)
        archive.unpack(self.zip, self.out, VERSION)
        self.assertEqual(self.unpacked(), files)

    def test_listing_requires_media_and_both_images(self):
        complete = listing_fixture()
        cases = [{k: v for k, v in complete.items() if k != name}
                 for name in ("images/hq.png", "images/overview.png")]
        cases.append({**complete, "orca-plugin.json": fixture()["orca-plugin.json"]})
        cases.append({**fixture(), "images/hq.png": png()})
        cases.append({**fixture(), "images/overview.png": png()})
        cases.append({**fixture(), "orca-plugin.json": complete["orca-plugin.json"]})
        for media in (
            {}, {"cover": COVER}, {"screenshots": [SCREENSHOT]},
            {**MEDIA, "cover": None},
            {**MEDIA, "cover": SCREENSHOT},
            {**MEDIA, "cover": "images/hq.png"},
            {**MEDIA, "cover": {"path": COVER["path"]}},
            {**MEDIA, "cover": {**COVER, "url": "https://example.invalid/hq.png"}},
            {**MEDIA, "cover": {**COVER, "path": "./images/hq.png"}},
            {**MEDIA, "cover": {**COVER, "alt": " "}},
            {**MEDIA, "cover": {**COVER, "alt": 1}},
            {**MEDIA, "screenshots": SCREENSHOT},
            {**MEDIA, "screenshots": []},
            {**MEDIA, "screenshots": [SCREENSHOT, SCREENSHOT]},
            {**MEDIA, "screenshots": [{**SCREENSHOT, "path": COVER["path"]}]},
            {**MEDIA, "screenshots": [{**SCREENSHOT, "alt": ""}]},
        ):
            cases.append(listing_fixture(media))
        for index, files in enumerate(cases):
            with self.subTest(index=index):
                self.zip.write_bytes(archive.build_zip(files))
                self.reject_unpack()

    def test_rejects_invalid_listing_images(self):
        valid = png()
        for data in (
            b"", b"not a png", b"\x00" + valid[1:], valid[:32],
            valid.replace(b"IHDR", b"tEXt"), png(1000, 1600), png(1599, 1000), png(1600, 1001),
            valid + bytes(1024 * 1024 + 1 - len(valid)),
        ):
            for name in ("images/hq.png", "images/overview.png"):
                with self.subTest(name=name, size=len(data), start=data[:24]):
                    self.zip.write_bytes(archive.build_zip({**listing_fixture(), name: data}))
                    self.reject_unpack()

    def test_rejects_other_png_paths(self):
        for name in ("hq.png", "images/other.png", "images/HQ.png", "images/hq.PNG",
                     "images/nested/hq.png", "assets/hq.png", "host/images/hq.png"):
            with self.subTest(name=name):
                self.zip.write_bytes(archive.build_zip({**listing_fixture(), name: png()}))
                self.reject_unpack()

    def test_filesystem_rejections(self):
        path = self.source / "extra.ts"
        path.symlink_to(self.source / "worker.ts")
        self.reject_pack()
        path.unlink()
        os.link(self.source / "worker.ts", path)
        self.reject_pack()
        path.unlink()
        os.mkfifo(path)
        self.reject_pack()
        path.unlink()
        path.mkdir()
        self.reject_pack()
        path.rmdir()
        (self.source / "worker.ts").chmod(0o755)
        self.reject_pack()

    def test_input_links_and_overlapping_output(self):
        link = self.root / "link"
        link.symlink_to(self.source, target_is_directory=True)
        with self.assertRaises((OSError, ValueError)):
            archive.pack(link, self.zip, VERSION)
        with self.assertRaises((OSError, ValueError)):
            archive.pack(self.source, self.source / "archive.zip", VERSION)
        archive.pack(self.source, self.zip, VERSION)
        link.unlink()
        link.symlink_to(self.zip)
        self.zip = link
        self.reject_unpack()

    def test_malformed_or_ambiguous_zip(self):
        valid = archive.build_zip(fixture())
        for data in (
            valid[:-1], valid + b"extra", b"prefix" + valid,
            valid.replace(deflate(b"MIT"), deflate(b"BAD"), 1),
            valid[:10] + b"\x01" + valid[11:],  # Local header timestamp.
            handmade_zip(fixture(), lambda name: ZIP_DEFLATED, level=0),
        ):
            self.assertNotEqual(data, valid)
            self.zip.write_bytes(data)
            self.reject_unpack()
        for name in ("../escape.ts", "a/../b.ts", "/absolute.ts", "a\\b.ts", "a//b.ts",
                     ".hidden.ts", "a:b.ts", "WORKER.ts", "worker.ts/more.ts", "a" * 256 + ".ts"):
            with self.subTest(name=name):
                self.zip.write_bytes(archive.build_zip({**fixture(), name: b"export {}"}))
                self.reject_unpack()
        for name, mode in [("other/file.ts", stat.S_IFREG), ("Agent-HQ/worker.ts", stat.S_IFREG),
                           ("Agent-HQ/x.ts", stat.S_IFLNK), ("Agent-HQ/x.ts", stat.S_IFIFO),
                           ("Agent-HQ/x.ts", stat.S_IFREG | 0o111)]:
            with self.subTest(name=name, mode=mode):
                self.zip.write_bytes(valid)
                entry = ZipInfo(name)
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = (mode | 0o644) << 16
                with ZipFile(self.zip, "a") as package, warnings.catch_warnings():
                    warnings.simplefilter("ignore", UserWarning)
                    package.writestr(entry, b"worker.ts")
                self.reject_unpack()
        self.assertFalse((self.root / "escape.ts").exists())

    def test_rejects_mixed_or_unsupported_compression(self):
        for method in (
            lambda name: ZIP_STORED if name == "README.md" else ZIP_DEFLATED,
            lambda name: ZIP_DEFLATED if name == "README.md" else ZIP_STORED,
            lambda name: ZIP_BZIP2,
        ):
            self.zip.write_bytes(handmade_zip(fixture(), method))
            with patch.object(archive, "collect", side_effect=AssertionError("read entries")):
                self.reject_unpack()

    def test_damaged_streams_fail_cleanly(self):
        corrupt = bytearray(archive.build_zip(fixture()))
        corrupt[data_offset(corrupt, "LICENSE")] = 0x07  # Reserved DEFLATE block type.
        overrun = declare_sizes(handmade_zip(fixture()), "worker.ts", 100_000, 100_000)
        for data in (corrupt, overrun):
            self.zip.write_bytes(data)
            result = subprocess.run(
                [sys.executable, "-B", archive.__file__, "unpack", self.zip, self.out, VERSION],
                capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 1, result.stderr)
            self.assertIn("Orca archive failed.", result.stderr)
            self.assertNotIn("Traceback", result.stderr)
            self.assertFalse(self.out.exists())

    def test_understated_size_does_not_inflate_whole_stream(self):
        data = archive.build_zip({**fixture(), "assets/big.js": b"x" * (32 * 1024 * 1024)})
        self.zip.write_bytes(declare_sizes(data, "assets/big.js", uncompressed=1))
        tracemalloc.start()
        self.addCleanup(tracemalloc.stop)
        self.reject_unpack()
        self.assertLess(tracemalloc.get_traced_memory()[1], 8 * 1024 * 1024)

    def test_listing_limits(self):
        (self.source / "extra.ts").write_bytes(b"x" * 1024 * 1024)
        archive.pack(self.source, self.zip, VERSION)
        with patch.object(archive, "MAX_BYTES", 1024 * 1024):
            self.reject_unpack()  # The limit covers expanded bytes, not the smaller ZIP.
            self.zip.unlink()
            self.reject_pack()
        files = fixture()
        for i in range(2000 - len(files)):
            files[f"assets/chunk-{i}.js"] = b"x"
        self.zip.write_bytes(archive.build_zip(files))
        archive.unpack(self.zip, self.out, VERSION)
        self.out = self.root / "too many"
        self.zip.write_bytes(archive.build_zip({**files, "assets/more.js": b"x"}))
        with patch.object(archive, "ZipFile", side_effect=AssertionError("too many entries")):
            self.reject_unpack()

    def test_existing_outputs_and_failure_cleanup(self):
        archive.pack(self.source, self.zip, VERSION)
        with self.assertRaises((OSError, ValueError)):
            archive.pack(self.source, self.zip, VERSION)
        self.out.symlink_to(self.source, target_is_directory=True)
        with self.assertRaises((OSError, ValueError)):
            archive.unpack(self.zip, self.out, VERSION)
        self.out.unlink()
        self.out.mkdir()
        keep = self.out / "keep"
        keep.write_text("unchanged")
        with self.assertRaises((OSError, ValueError)):
            archive.unpack(self.zip, self.out, VERSION)
        self.assertEqual(keep.read_text(), "unchanged")
        self.out = self.root / "new"
        before = set(self.root.iterdir())
        with patch.object(os, "rename", side_effect=OSError("publish failed")):
            self.reject_unpack()
        self.assertEqual(set(self.root.iterdir()), before)


if __name__ == "__main__":
    unittest.main()
