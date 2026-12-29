#!/usr/bin/env python3
"""Tag a stable release: hq-vX.Y.Z at the app source and vX.Y.Z at its Orca plugin tree.

The plugin commit holds the Orca ZIP's content, manifest at the root, with the source commit
as its only parent. Without --push no tag is created. The caller checks the ZIP's digest
against the trusted build, which also supplies the expected tree.
"""

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import BadZipFile
import zlib

import orca_archive as archive


REPOSITORY = archive.REPOSITORY
ORIGINS = (REPOSITORY, REPOSITORY + ".git")
IDENTITY = ("Agent HQ release", "release@agent-productivity-hq.invalid")
OID = re.compile(r"[0-9a-f]{40}")


def git(repo, *args, data=b"", env=None):
    result = subprocess.run(
        ["git", "-C", str(repo), *args], input=data, capture_output=True, timeout=120,
        env={**os.environ, "GIT_NO_REPLACE_OBJECTS": "1", "GIT_TERMINAL_PROMPT": "0",
             **(env or {})},
    )
    if result.returncode:
        detail = result.stderr.decode(errors="replace").strip()
        raise ValueError(f"git {' '.join(args)} failed: {detail}")
    return result.stdout.decode().strip()


def credentials():
    """Let Git use the workflow's GH_TOKEN through gh without writing any configuration."""
    if not os.environ.get("GH_TOKEN"):
        return ()
    return ("-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential")


def check_origin(repo, origins):
    # get-url reports the addresses Git will really use, after any rewrite or push URL.
    for direction in ((), ("--push",)):
        urls = git(repo, "remote", "get-url", *direction, "--all", "origin").splitlines()
        if len(urls) != 1 or urls[0] not in origins:
            raise ValueError(f"Expected origin to be {REPOSITORY}")


def read_package(path, version):
    """Validate the ZIP's content in memory.

    Unlike unpack, this does not rebuild the ZIP: DEFLATE bytes differ between zlib builds,
    and the expected tree already fixes every path and byte.
    """
    files, _, _ = archive.read_archive(path, version)
    if (json.loads(files["orca-plugin.json"])["repository"] != REPOSITORY
            or not any(name.startswith("source/") for name in files)):
        raise ValueError("Expected the main repository manifest and the source folder")
    return files


def plugin_commit(repo, files, version, source, expected_tree):
    """Write the plugin commit to the object store, leaving the checkout and its index alone."""
    with TemporaryDirectory(prefix="hq-orca-index.") as scratch:
        index = {"GIT_INDEX_FILE": str(Path(scratch) / "index")}
        entries = []
        for name, data in sorted(files.items()):
            blob = git(repo, "hash-object", "-w", "--no-filters", "--stdin", data=data)
            entries.append(f"100644 {blob}\t{name}\n")
        git(repo, "update-index", "--index-info", data="".join(entries).encode(), env=index)
        tree = git(repo, "write-tree", env=index)
    if tree != expected_tree:
        raise ValueError(f"Orca ZIP tree {tree} differs from the expected {expected_tree}")
    # Every input to the commit ID is fixed, so a retry recreates the same commit.
    when = git(repo, "log", "-1", "--no-show-signature", "--format=%ct", source)
    name, email = IDENTITY
    identity = {
        f"GIT_{role}_{key}": value
        for role in ("AUTHOR", "COMMITTER")
        for key, value in (("NAME", name), ("EMAIL", email), ("DATE", f"@{when} +0000"))
    }
    message = f"Agent HQ {version} Orca plugin\n\nSource: {source}\n"
    return git(repo, "-c", "i18n.commitEncoding=UTF-8", "commit-tree", "--no-gpg-sign", tree,
               "-p", source, data=message.encode(), env=identity)


def published(repo, tags):
    """True if origin has exactly these lightweight tags, False if it has neither."""
    output = git(repo, *credentials(), "ls-remote", "origin", *tags)
    found = {ref: oid for oid, ref in (line.split("\t") for line in output.splitlines())
             if ref in tags}
    if not found:
        return False
    if found == tags:
        return True
    raise ValueError(f"Conflicting or partial release tags on origin: {found}")


def release(version, source, zip_path, expected_tree, push=False, repo=Path("."),
            origins=ORIGINS):
    """Return the release state and plugin commit. Only tests replace the allowed origins."""
    if not archive.VERSION.fullmatch(version):
        raise ValueError("Expected a stable X.Y.Z version")
    if tuple(map(int, version.split("."))) <= archive.LAST_LEGACY_RELEASE:
        raise ValueError("Historical release tags must stay unchanged")
    if not OID.fullmatch(source) or not OID.fullmatch(expected_tree):
        raise ValueError("Expected full source commit and tree IDs")
    if git(repo, "rev-parse", "--verify", "HEAD^{commit}") != source:
        raise ValueError("The source commit is not HEAD")
    package = json.loads(git(repo, "cat-file", "blob", f"{source}:package.json"))
    if not isinstance(package, dict) or package.get("version") != version:
        raise ValueError("The source package.json has another version")
    if push:
        check_origin(repo, origins)
    plugin = plugin_commit(repo, read_package(zip_path, version), version, source, expected_tree)
    tags = {f"refs/tags/hq-v{version}": source, f"refs/tags/v{version}": plugin}
    if published(repo, tags):
        return "already published", plugin
    if not push:
        return "ready", plugin
    # No force: Git refuses to move a tag, and --atomic creates both or neither.
    git(repo, *credentials(), "push", "--atomic", "--no-follow-tags", "origin",
        *(f"{oid}:{ref}" for ref, oid in tags.items()))
    if not published(repo, tags):
        raise ValueError("Origin did not record the release tags")
    return "published", plugin


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", metavar="X.Y.Z")
    parser.add_argument("source", metavar="source-sha")
    parser.add_argument("zip", type=Path)
    parser.add_argument("tree", metavar="expected-tree-sha")
    parser.add_argument("--push", action="store_true")
    args = parser.parse_args()
    try:
        state, plugin = release(args.version, args.source, args.zip, args.tree, args.push)
    except (OSError, ValueError, EOFError, BadZipFile, zlib.error, RecursionError,
            NotImplementedError, subprocess.TimeoutExpired) as error:
        parser.exit(1, f"Orca release tags failed. {error}\n")
    print(f"Release tags {state}: hq-v{args.version} {args.source}, v{args.version} {plugin}")


if __name__ == "__main__":
    main()
