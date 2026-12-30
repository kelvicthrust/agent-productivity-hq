#!/usr/bin/env python3
"""Pack fresh universal Orca output or unpack its checksum-verified release ZIP."""

import argparse
from functools import partial
from io import BytesIO
import json
import os
from pathlib import Path
import re
import stat
import struct
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED
import zlib


PREFIX = "Agent-HQ/"
COMPRESS_LEVEL = 9
MAX_FILES = 2000
MIB = 1024 * 1024
MAX_BYTES = 50 * MIB
MAX_PATH = 240
COVER_IMAGE = "images/hq.png"
SCREENSHOT_IMAGE = "images/overview.png"
LISTING_IMAGES = {COVER_IMAGE, SCREENSHOT_IMAGE}
# PNG signature, then the 13-byte IHDR chunk, which starts with width and height.
LISTING_HEADER = b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR" + struct.pack(">II", 1600, 1000)
VERSION = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}")
REPOSITORY = "https://github.com/kelvicthrust/agent-productivity-hq"
# v1.9.0 to v1.9.2 were published from a separate plugin repository. Test builds
# already name the new one while still at 1.9.2, so that version accepts either.
LEGACY_REPOSITORY = "https://github.com/kelvicthrust/orca-agent-hq"
FIRST_LEGACY_RELEASE = (1, 9, 0)
LAST_LEGACY_RELEASE = (1, 9, 2)
PACKAGE_FILE = re.compile(
    r"README\.md|orca-plugin\.json|[^/]+\.ts|(?:host/)?(?:LICENSE|THIRD-PARTY-NOTICES\.txt)"
    r"|images/(?:hq|overview)\.png"
    r"|host/(?:bin/[^/]+\.js|(?:runtime/app/)?package\.json|runtime/app/(?:src|vendor)/.+\.(?:js|mjs|sql))"
    r"|(?:host/runtime/app/dist/client/)?(?:index\.html|appearance\.js|logbook\.svg"
    r"|licenses/[^/]+\.txt|THIRD-PARTY-NOTICES\.txt|assets/[^/]+\.(?:css|js|svg|woff2))"
    # Readable client source, matching the inputs listed in pack-orca-source.ts.
    r"|source/(?:index\.html|vite\.config\.ts|package\.json|pnpm-(?:lock|workspace)\.yaml"
    r"|scripts/(?:pack-orca-assets|third-party-notices)\.ts"
    r"|plugins/paseo-agent-productivity/shared/(?:about|work-review-provider|report-contracts)\.ts"
    r"|src/client/(?:[^/]+/)*[^/]+\.(?:ts|tsx|css)|src/shared/(?:[^/]+/)*[^/]+\.ts)"
)
# Required after 1.9.2, and whenever source/ is present. Earlier releases may omit it.
SOURCE_FILES = {
    "source/index.html", "source/vite.config.ts", "source/package.json",
    "source/pnpm-lock.yaml", "source/pnpm-workspace.yaml", "source/scripts/pack-orca-assets.ts",
    "source/scripts/third-party-notices.ts", "source/src/shared/orca-request.ts",
    "source/plugins/paseo-agent-productivity/shared/about.ts",
    "source/plugins/paseo-agent-productivity/shared/work-review-provider.ts",
    "source/plugins/paseo-agent-productivity/shared/report-contracts.ts",
}
# These integrations existed in older archives. They must never return to
# source-bearing releases, including inside a renamed or bundled module.
EXCLUDED_INTEGRATIONS = re.compile(
    r"host/runtime/app/src/server/integrations/(?:claudePlan/(?!index\.js$)"
    r"|claudeCapture/(?:assets/|(?:apply|health|plan|wrapper)\.js$))"
)
EXCLUDED_RUNTIME = re.compile(
    rb"Claude Code-credentials|\.credentials\.json|/api/oauth/usage|/bin/sh\b"
)
FORBIDDEN = re.compile(
    rb"[\x00-\x08\x0e-\x1f\x7f]|/(?:Users|home|private/tmp|(?:private/)?var/folders)/"
    rb"""|__HQ_(?:VERSION|SSH_TARGET)__|\bscope["']?\s*[:=]\s*["']?app\b"""
    rb"|\bapp\.asar\b|-----BEGIN [A-Z ]*PRIVATE KEY-----"
)


def check_path(name):
    parts = name.split("/")
    if len(name) > MAX_PATH or len(parts) > 16 or any(
        not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", part)
        or part.endswith(".") or part.lower() == "node_modules" for part in parts
    ):
        raise ValueError("Unsafe Orca package path")


def check_file(name, data):
    if name.endswith(".woff2"):
        if len(data) < 48 or data[:4] != b"wOF2" or int.from_bytes(data[8:12], "big") != len(data):
            raise ValueError(f"Invalid WOFF2 font in {name}")
        return
    if name in LISTING_IMAGES:
        if len(data) < 33 or not data.startswith(LISTING_HEADER):
            raise ValueError(f"Expected a 1600x1000 PNG in {name}")
        return
    # Vite emits single-byte terminal key values as string literals in the
    # Paseo client. Older minified builds used template strings instead.
    inspected = data
    if name == "host/runtime/app/vendor/paseo.js":
        inspected = re.sub(rb"return`[\x01\x03-\x05\x1a\x7f]`", b"return``", data)
        inspected = re.sub(rb'return "[\x01\x03-\x05\x1a\x7f]";', b'return "";', inspected)
    if not data or data.startswith((b"#!", b"!<arch>\n", b"MZ")) or FORBIDDEN.search(inspected):
        raise ValueError(f"Unexpected content in {name}")
    data.decode("utf-8")


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate manifest field")
    return fields


def is_listing_media(media):
    def is_image(value, path):
        return (isinstance(value, dict) and value.keys() == {"path", "alt"} and value["path"] == path
                and isinstance(value["alt"], str) and bool(value["alt"].strip()))

    screenshots = media.get("screenshots")
    return (is_image(media.get("cover"), COVER_IMAGE) and isinstance(screenshots, list)
            and len(screenshots) == 1 and is_image(screenshots[0], SCREENSHOT_IMAGE))


def check_package(files, version):
    if not VERSION.fullmatch(version):
        raise ValueError("Expected a stable X.Y.Z version")
    required = {
        "README.md", "LICENSE", "orca-plugin.json", "index.html", "universal.ts", "worker.ts",
        "orca-request.ts", "orca-agents.ts", "host/package.json", "host/bin/orca-host.js",
        "host/runtime/app/package.json", "host/runtime/app/src/server/boot.js",
        "host/runtime/app/dist/client/index.html",
    }
    release = tuple(map(int, version.split(".")))
    has_source = release > LAST_LEGACY_RELEASE or any(
        name.startswith("source/") for name in files
    )
    if has_source:
        required |= SOURCE_FILES
        for name, data in files.items():
            if EXCLUDED_INTEGRATIONS.match(name) or (
                name.endswith((".js", ".mjs", ".ts")) and EXCLUDED_RUNTIME.search(data)
            ):
                raise ValueError(f"Excluded Orca integration in {name}")
    if not required.issubset(files) or (
        has_source and not any(name.startswith("source/src/client/") for name in files)
    ):
        raise ValueError("Incomplete universal Orca package")

    def manifest(path, **expected):
        value = json.loads(files[path].decode("utf-8"), object_pairs_hook=unique_fields)
        if not isinstance(value, dict) or any(
            type(value.get(key)) is not type(item) or value[key] != item
            for key, item in dict(expected, version=version).items()
        ):
            raise ValueError(f"Incorrect package identity in {path}")
        return value

    plugin = manifest(
        "orca-plugin.json", manifestVersion=2, id="agent-productivity-hq", name="Agent HQ",
        license="MIT", main="universal.ts", execution="trusted-worker", pluginApi=1,
        engines={"orca": ">=1.4.316"},
        capabilities=[{"kind": "storage:own"}, {"kind": "secrets:own"},
                      {"kind": "workspace:read"}, {"kind": "agent:read"}],
    )
    repositories = ()
    if FIRST_LEGACY_RELEASE <= release <= LAST_LEGACY_RELEASE:
        repositories += (LEGACY_REPOSITORY,)
    if release >= LAST_LEGACY_RELEASE:
        repositories += (REPOSITORY,)
    if plugin.get("repository") not in repositories:
        raise ValueError("Incorrect package identity in orca-plugin.json")
    contributes = plugin.get("contributes")
    panels = contributes.get("panels") if isinstance(contributes, dict) else None
    if ("publisher" in plugin or "scope" in plugin or not isinstance(panels, list) or len(panels) != 1
            or not isinstance(panels[0], dict) or panels[0].get("id") != "hq"
            or panels[0].get("entry") != "index.html" or panels[0].get("ui") != "html"):
        raise ValueError("Unexpected Orca scope or panel")
    # Earlier releases have no listing images. Any trace of them requires the complete set.
    if (("cover" in plugin or "screenshots" in plugin or not LISTING_IMAGES.isdisjoint(files))
            and not (LISTING_IMAGES.issubset(files) and is_listing_media(plugin))):
        raise ValueError("Incomplete or invalid Orca listing images")
    manifest("host/package.json", name="@kelvicthrust/orca-agent-productivity-hq",
             type="module", private=True)
    manifest("host/runtime/app/package.json", name="agent-productivity", type="module")
    if has_source:
        manifest("source/package.json", name="agent-productivity-hq")
    if (b'const TARGET = "";' not in files["worker.ts"]
            or f'const VERSION = "{version}";'.encode() not in files["worker.ts"]
            or f'const version = "{version}";'.encode() not in files["universal.ts"]):
        raise ValueError("Expected unpinned Orca workers at the release version")


def collect(entries, version):
    """Apply the same limits and case-insensitive path rules in both directions."""
    files = {}
    paths = {}
    remaining = MAX_BYTES
    for name, size, read in entries:
        check_path(name)
        if not PACKAGE_FILE.fullmatch(name):
            raise ValueError(f"Unexpected Orca file at {name}")
        if (name.endswith((".ts", ".json")) or name in LISTING_IMAGES) and size > MIB:
            raise ValueError(f"File exceeds 1 MiB in {name}")
        if name in files or len(files) >= MAX_FILES or size > remaining:
            raise ValueError("Duplicate file or Orca package limit exceeded")
        parts = name.split("/")
        for i in range(1, len(parts) + 1):
            path = "/".join(parts[:i])
            entry = (path, i == len(parts))
            if paths.setdefault(path.lower(), entry) != entry:
                raise ValueError("Conflicting Orca package paths")
        data = read()
        if len(data) != size:
            raise ValueError("Unexpected Orca file size")
        check_file(name, data)
        files[name] = data
        remaining -= size
    check_package(files, version)
    return files


def read_file(path, info, parent=None):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=parent)
    with os.fdopen(fd, "rb") as source:
        if os.fstat(fd) != info:
            raise ValueError("Orca input changed during inspection")
        return source.read(info.st_size + 1)


def folder_entries(folder, prefix="", parent=None):
    directory = os.open(folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    try:
        with os.scandir(directory) as entries:
            empty = True
            for entry in entries:
                empty = False
                name = prefix + entry.name
                info = entry.stat(follow_symlinks=False)
                if stat.S_ISDIR(info.st_mode):
                    check_path(name)
                    yield from folder_entries(entry.name, name + "/", directory)
                elif stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and not info.st_mode & 0o111:
                    yield name, info.st_size, partial(read_file, entry.name, info, directory)
                else:
                    raise ValueError("Expected regular non-executable Orca files")
            if empty:
                raise ValueError("Empty directories cannot round-trip in this package")
    finally:
        os.close(directory)


def build_zip(files, compression=ZIP_DEFLATED):
    # Fixed order, timestamp, permissions and level avoid filesystem drift. DEFLATE bytes can
    # also differ between zlib builds, so canonical unpacking needs output matching the packer's.
    buffer = BytesIO()
    with ZipFile(buffer, "w", allowZip64=False) as package:
        for name in sorted(files):
            entry = ZipInfo(PREFIX + name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            package.writestr(entry, files[name], compression, COMPRESS_LEVEL)
    return buffer.getvalue()


def read_entry(package, entry):
    # An unbounded read can inflate far past the declared size before trimming the result.
    with package.open(entry) as source:
        return source.read(entry.file_size + 1)


def zip_entries(package):
    for entry in package.infolist():
        if (not entry.orig_filename.startswith(PREFIX) or entry.flag_bits
                or (entry.compress_type == ZIP_STORED and entry.file_size != entry.compress_size)
                or entry.external_attr >> 16 != stat.S_IFREG | 0o644):
            raise ValueError("Unexpected Orca ZIP entry")
        name = entry.orig_filename[len(PREFIX):]
        yield name, entry.file_size, partial(read_entry, package, entry)


def pack(folder, archive, version):
    if archive.parent.resolve().is_relative_to(folder.resolve()):
        raise ValueError("Write the archive outside the plugin folder")
    files = collect(folder_entries(folder), version)
    with TemporaryDirectory(dir=archive.parent, prefix=".orca-") as scratch:
        staged = Path(scratch) / "plugin.zip"
        staged.write_bytes(build_zip(files))
        staged.chmod(0o644)
        os.link(staged, archive)  # Publish complete bytes only if the name is still free.


def read_archive(archive, version):
    info = archive.lstat()
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("Expected a regular ZIP and a new or empty directory")
    # Two paths per file, ZIP headers and DEFLATE framing fit within 2 MiB at the listing limits.
    if info.st_size > MAX_BYTES + 2 * MIB:
        raise ValueError("Oversized Orca ZIP")
    data = read_file(archive, info)
    # ZipFile allocates the central directory on open. Bound it first using the
    # fixed 22-byte end record of our single-disk, comment-free, non-ZIP64 format.
    if data[-22:-14] != b"PK\x05\x06" + bytes(4) or data[-42:-38] == b"PK\x06\x07":
        raise ValueError("Invalid Orca ZIP end record")
    count, total, size, offset, comment = struct.unpack("<HHIIH", data[-14:])
    if (comment or count != total or total > MAX_FILES or offset + size != len(data) - 22
            or size > total * (46 + len(PREFIX) + MAX_PATH)):
        raise ValueError("Invalid Orca ZIP directory")
    with ZipFile(BytesIO(data)) as package:
        methods = {entry.compress_type for entry in package.infolist()}
        # Earlier releases, through v1.9.1, are entirely stored.
        if methods not in ({ZIP_DEFLATED}, {ZIP_STORED}):
            raise ValueError("Unexpected Orca ZIP compression")
        files = collect(zip_entries(package), version)
    return files, data, methods.pop()


def unpack(archive, output, version):
    if output.is_symlink():
        raise ValueError("Expected a regular ZIP and a new or empty directory")
    files, data, method = read_archive(archive, version)
    # Require one exact representation, including local headers, attributes and end record.
    if build_zip(files, method) != data:
        raise ValueError("Noncanonical Orca ZIP")
    with TemporaryDirectory(dir=output.parent, prefix=".orca-") as scratch:
        staged = Path(scratch) / "plugin"
        staged.mkdir(mode=0o755)
        for name, contents in files.items():
            # The embedded host rejects group- or world-writable ancestors and files.
            parent = staged
            *directories, filename = name.split("/")
            for directory in directories:
                parent /= directory
                parent.mkdir(mode=0o755, exist_ok=True)
            fd = os.open(parent / filename, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
            with os.fdopen(fd, "wb") as stream:
                stream.write(contents)
        os.rename(staged, output)  # POSIX rejects files, symlinks and nonempty directories.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("pack", "unpack"))
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("version", metavar="X.Y.Z")
    args = parser.parse_args()
    try:
        operation = pack if args.command == "pack" else unpack
        operation(args.source, args.destination, args.version)
    except (OSError, ValueError, EOFError, BadZipFile, zlib.error,
            RecursionError, NotImplementedError) as error:
        parser.exit(1, f"Orca archive failed. {error}\n")


if __name__ == "__main__":
    main()
