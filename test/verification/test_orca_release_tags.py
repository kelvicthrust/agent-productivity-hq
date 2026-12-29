"""Run with python3 -B test/verification/test_orca_release_tags.py."""

import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import BadZipFile


ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "scripts"), str(Path(__file__).resolve().parent)]
import orca_archive as archive
import orca_release_tags as release_tags
from test_orca_archive import release_fixture


VERSION = "1.9.3"
HQ = f"refs/tags/hq-v{VERSION}"
PLUGIN = f"refs/tags/v{VERSION}"


def package():
    return release_fixture(VERSION, archive.REPOSITORY, source=True)


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True,
                          capture_output=True, text=True).stdout.strip()


def write(folder, files):
    for name, data in files.items():
        file = folder / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)


class OrcaReleaseTags(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory(prefix="hq release tags ")
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        # Keep the machine's Git configuration and any token out of these repositories.
        environment = patch.dict(os.environ, {
            "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
        })
        environment.start()
        self.addCleanup(environment.stop)
        os.environ.pop("GH_TOKEN", None)
        self.repo = self.root / "repo"
        self.origin = self.root / "origin.git"
        git(self.root, "init", "--quiet", "--bare", str(self.origin))
        git(self.root, "init", "--quiet", "-b", "main", str(self.repo))
        git(self.repo, "remote", "add", "origin", str(self.origin))
        self.source = self.commit(VERSION)
        self.zip = self.root / "plugin.zip"
        self.zip.write_bytes(archive.build_zip(package()))
        self.tree = self.directory_tree(package())

    def commit(self, version):
        (self.repo / "package.json").write_text(json.dumps({"version": version}))
        git(self.repo, "add", "package.json")
        git(self.repo, "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
            "commit", "--quiet", "--allow-empty", "-m", "Source")
        return git(self.repo, "rev-parse", "HEAD")

    def directory_tree(self, files):
        """The tree as the build computes it: Git's own index of the verified folder."""
        scratch = TemporaryDirectory(dir=self.root)
        self.addCleanup(scratch.cleanup)
        folder = Path(scratch.name)
        write(folder, files)
        git(folder, "init", "--quiet")
        git(folder, "add", "--force", "--", ".")
        return git(folder, "write-tree")

    def release(self, **changes):
        values = dict(version=VERSION, source=self.source, zip_path=self.zip,
                      expected_tree=self.tree, repo=self.repo, origins=(str(self.origin),))
        return release_tags.release(**{**values, **changes})

    def remote_tags(self):
        output = git(self.origin, "for-each-ref",
                     "--format=%(refname) %(objecttype) %(objectname)", "refs/tags")
        return {ref: (kind, oid) for ref, kind, oid in map(str.split, output.splitlines())}

    def checkout_state(self):
        status = git(self.repo, "--no-optional-locks", "status", "--porcelain")
        return (git(self.repo, "symbolic-ref", "HEAD"), git(self.repo, "rev-parse", "HEAD"),
                status, (self.repo / ".git/index").read_bytes(), git(self.repo, "tag", "--list"))

    def test_publishes_lightweight_pair_without_touching_the_checkout(self):
        (self.repo / "package.json").write_text('{"version":"9.9.9"}')  # Uncommitted work.
        before = self.checkout_state()
        state, plugin = self.release(push=True)
        self.assertEqual(state, "published")
        self.assertEqual(self.checkout_state(), before)
        self.assertEqual(self.remote_tags(),
                         {HQ: ("commit", self.source), PLUGIN: ("commit", plugin)})

        header = git(self.repo, "cat-file", "commit", plugin).split("\n\n")[0].splitlines()
        when = git(self.repo, "log", "-1", "--format=%ct", self.source)
        identity = "Agent HQ release <release@agent-productivity-hq.invalid> " + when + " +0000"
        self.assertEqual(header, [f"tree {self.tree}", f"parent {self.source}",
                                  f"author {identity}", f"committer {identity}"])
        self.assertEqual(git(self.repo, "ls-tree", "-r", "--name-only", plugin).splitlines(),
                         sorted(package()))
        self.assertEqual(git(self.origin, "show", f"{plugin}:worker.ts").encode(),
                         package()["worker.ts"])

    def test_identical_retry_does_not_push(self):
        _, plugin = self.release(push=True)
        before = self.remote_tags()
        with patch.object(release_tags, "git", wraps=release_tags.git) as calls:
            for push in (True, False):
                self.assertEqual(self.release(push=push), ("already published", plugin))
        self.assertFalse(any("push" in call.args for call in calls.call_args_list))
        self.assertEqual(self.remote_tags(), before)

    def test_preflight_is_deterministic_and_creates_no_tags(self):
        state, plugin = self.release()
        self.assertEqual(state, "ready")
        git(self.repo, "config", "i18n.commitEncoding", "ISO-8859-1")
        with patch.dict(os.environ, {"GIT_AUTHOR_NAME": "Other", "GIT_COMMITTER_DATE": "@1 +0100"}):
            self.assertEqual(self.release(), ("ready", plugin))
        self.assertEqual(self.remote_tags(), {})
        self.assertEqual(git(self.repo, "tag", "--list"), "")

    def test_rejects_collisions_and_partial_pairs(self):
        _, plugin = self.release()
        git(self.repo, "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
            "tag", "--no-sign", "-a", "-m", "Annotated", "annotated", plugin)
        for name, existing in {
            "source tag only": {HQ: self.source},
            "plugin tag only": {PLUGIN: plugin},
            "earlier tag at the source": {PLUGIN: self.source},
            "swapped": {HQ: plugin, PLUGIN: self.source},
            "annotated": {HQ: self.source, PLUGIN: "refs/tags/annotated"},
        }.items():
            with self.subTest(name):
                git(self.repo, "push", "--quiet", "origin",
                    *(f"{oid}:{ref}" for ref, oid in existing.items()))
                before = self.remote_tags()
                for push in (False, True):
                    with self.assertRaisesRegex(ValueError, "Conflicting or partial"):
                        self.release(push=push)
                self.assertEqual(self.remote_tags(), before)
                for ref in before:
                    git(self.origin, "update-ref", "-d", ref)

    def test_refused_tag_leaves_neither(self):
        hook = self.origin / "hooks/update"
        hook.parent.mkdir(exist_ok=True)
        hook.write_text(f'#!/bin/sh\ntest "$1" != {PLUGIN}\n')
        hook.chmod(0o755)
        with self.assertRaisesRegex(ValueError, "push"):
            self.release(push=True)
        self.assertEqual(self.remote_tags(), {})

    def reject(self, **changes):
        with self.assertRaises((ValueError, OSError, BadZipFile)):
            self.release(push=True, **changes)
        self.assertEqual(self.remote_tags(), {})

    def test_rejects_malformed_arguments(self):
        for changes in (
            {"version": "v1.9.0"}, {"version": "1.9.0-rc.1"}, {"version": "1.9.1"},
            {"source": self.source[:12]}, {"source": "HEAD"}, {"source": "0" * 40},
            {"expected_tree": self.tree[:12]}, {"expected_tree": "0" * 40},
            {"zip_path": self.root / "missing.zip"},
        ):
            with self.subTest(changes):
                self.reject(**changes)

    def test_source_must_be_head_with_the_release_version(self):
        earlier = self.source
        self.source = self.commit("1.9.1")
        self.reject()  # HEAD's package version differs.
        self.reject(source=earlier)  # The right version, but no longer HEAD.

    def test_rejects_other_manifests_and_missing_source(self):
        for name, files in {
            "separate plugin repository": {
                **release_fixture(VERSION, archive.LEGACY_REPOSITORY, source=True),
            },
            "no source folder": release_fixture(VERSION, archive.REPOSITORY),
        }.items():
            with self.subTest(name):
                self.zip.write_bytes(archive.build_zip(files))
                self.reject(expected_tree=self.directory_tree(files))

    def test_rejects_unsafe_zips(self):
        valid = self.zip.read_bytes()
        for data in (b"", valid[:-1], valid + b"extra"):
            with self.subTest(length=len(data)):
                self.zip.write_bytes(data)
                self.reject()
        link = self.root / "link.zip"
        self.zip.write_bytes(valid)
        link.symlink_to(self.zip)
        self.reject(zip_path=link)
        os.truncate(self.zip, archive.MAX_BYTES + 2 * archive.MIB + 1)
        self.reject()
        many = {f"assets/chunk-{i}.js": b"x" for i in range(archive.MAX_FILES + 1)}
        self.zip.write_bytes(archive.build_zip(many))
        with patch.object(archive, "ZipFile", side_effect=AssertionError("too many entries")):
            self.reject()

    def test_push_requires_the_main_repository_origin(self):
        refused = "Expected origin to be"
        with self.assertRaisesRegex(ValueError, refused):
            self.release(push=True, origins=release_tags.ORIGINS)
        for url in release_tags.ORIGINS:
            git(self.repo, "remote", "set-url", "origin", url)
            release_tags.check_origin(self.repo, release_tags.ORIGINS)
        for key, value in (
            ("remote.origin.pushurl", str(self.origin)),
            (f"url.{self.origin}.insteadOf", release_tags.ORIGINS[1]),
        ):
            with self.subTest(key=key):
                git(self.repo, "config", key, value)
                with self.assertRaisesRegex(ValueError, refused):
                    release_tags.check_origin(self.repo, release_tags.ORIGINS)
                git(self.repo, "config", "--unset", key)
        self.assertEqual(self.remote_tags(), {})

    def test_cli(self):
        def run(*extra):
            return subprocess.run(
                [sys.executable, "-B", release_tags.__file__, VERSION, self.source, self.zip,
                 self.tree, *extra], cwd=self.repo, capture_output=True, text=True)

        result = run()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Release tags ready", result.stdout)
        result = run("--push")  # The local origin is not the main repository.
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("Orca release tags failed.", result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(self.remote_tags(), {})


if __name__ == "__main__":
    unittest.main()
