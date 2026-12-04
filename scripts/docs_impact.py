#!/usr/bin/env python3
"""Report which documentation may be affected by changes against a Git base."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys


MAPPINGS = {"pages": "review", "generated": "rebuild", "pictures": "recapture", "diagrams": "review diagram"}


def git(root, *args):
    result = subprocess.run(["git", *args], cwd=root, capture_output=True)
    if result.returncode:
        raise ValueError(f"git {args[0]} failed: {os.fsdecode(result.stderr).strip()}")
    return os.fsdecode(result.stdout)


def changed_paths(root, base):
    revision = git(root, "rev-parse", "--verify", "--end-of-options", f"{base}^{{commit}}").strip()
    ancestor = git(root, "merge-base", revision, "HEAD").strip()
    diff = ("diff", "--name-only", "--no-renames", "-z")
    parts = (
        git(root, *diff, ancestor, "HEAD", "--"),
        git(root, *diff, "--cached", "HEAD", "--"),
        git(root, *diff, "--"),
        git(root, "ls-files", "--others", "--exclude-standard", "-z"),
    )
    return sorted(set("".join(parts).split("\0")) - {""})


def matches(path, rules):
    return any(path.startswith(rule) if rule.endswith("/") else path == rule for rule in rules)


def impact(changed, sources):
    named = []
    for group, label in MAPPINGS.items():
        for name, rules in sources[group].items():
            named.extend(rules)
            affected = [path for path in changed if matches(path, rules)]
            if affected:
                yield label, name, affected
    for path in changed:
        if matches(path, sources["covered"]) and not matches(path, [*named, *sources["ignored"]]):
            yield "consider", path, []


def path_rule(value):
    return (isinstance(value, str) and "\\" not in value and
            all(part not in ("", ".", "..") for part in value.removesuffix("/").split("/")))


def load_sources(path):
    sources = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(sources, dict) or set(sources) != {*MAPPINGS, "covered", "ignored"}:
        raise ValueError("sources.json must contain pages, generated, pictures, diagrams, covered and ignored")
    lists = [(key, sources[key]) for key in ("covered", "ignored")]
    for key in MAPPINGS:
        if not isinstance(sources[key], dict):
            raise ValueError(f"sources.json {key} must map names to source lists")
        for name, rules in sources[key].items():
            if not name.strip() or not rules:
                raise ValueError(f"sources.json {key} entries need a name and owning sources")
            lists.append((f"{key}.{name}", rules))
    for key, rules in lists:
        if not isinstance(rules, list) or not all(path_rule(rule) for rule in rules):
            raise ValueError(f"sources.json {key} must list repository-relative files or directories ending in /")
    return sources


# Pages written by docs/site/scripts/generate.mjs (ignored by Git), their routes and owning sources.
GENERATED_FILES = {"whats-new.md": ["docs/releases/", "package.json"]}
GENERATED_ROUTES = {"whats-new.md": "whats-new"}

# Markdown extensions Astro builds as pages; Starlight's docs loader reads .md and .mdx.
MARKDOWN_SUFFIXES = (".md", ".markdown", ".mdown", ".mkdn", ".mkd", ".mdwn", ".mdx")
ARTICLE_SUFFIXES = (".md", ".mdx")
CUSTOM_SUFFIXES = (".astro", ".html") + MARKDOWN_SUFFIXES


def check_map(root, site, sources):
    docs = site / "src/content/docs"
    if not docs.is_dir():
        raise ValueError("missing src/content/docs")
    custom = site / "src/pages"
    authored = set()
    custom_routes = set()
    contents = {}
    # Astro owns article routes and fails the build on duplicates
    # (prerenderConflictBehavior: 'error' in astro.config.mjs), except for
    # byte-identical articles, which its loader merges silently; those are rejected here.
    for tree, suffixes in ((docs, ARTICLE_SUFFIXES), (custom, CUSTOM_SUFFIXES)):
        for file in tree.rglob("*"):
            path = file.relative_to(tree)
            # Astro's route walker skips underscore-prefixed files and directories;
            # Starlight's loader skips underscore-prefixed article files and dot directories.
            skipped = (path.name.startswith("_") or any(part.startswith(".") for part in path.parts)
                       if tree == docs else any(part.startswith("_") for part in path.parts))
            if not file.is_file() or skipped or (tree == docs and path.as_posix() in GENERATED_FILES):
                continue
            if tree == docs and file.suffix in MARKDOWN_SUFFIXES and file.suffix not in suffixes:
                raise ValueError(f"Starlight does not load {file.relative_to(site).as_posix()}; use .md or .mdx")
            if file.suffix not in suffixes:
                continue
            name = file.relative_to(site).as_posix()
            authored.add(name)
            if tree == custom:
                custom_routes.add(path.with_suffix("").as_posix().removesuffix("/index"))
            if tree != docs:
                continue
            # Any two identical articles are rejected; duplicate copies serve no reader.
            body = file.read_bytes()
            if body in contents:
                raise ValueError(f"identical pages would merge into one route: {contents[body]} and {name}")
            contents[body] = name
    if authored != sources["pages"].keys():
        missing = sorted(authored - sources["pages"].keys())
        extra = sorted(sources["pages"].keys() - authored)
        raise ValueError(f"hand-written page map mismatch: missing {missing}, extra {extra}")

    # scripts/generate.mjs writes these pages; their routes and sources are fixed.
    targets = {route: GENERATED_FILES[file] for file, route in GENERATED_ROUTES.items()}
    if custom_routes & targets.keys():
        raise ValueError("hand-written pages cannot use generated page paths")
    if (targets.keys() != sources["generated"].keys() or
            any(source not in sources["generated"][page] for page, owners in targets.items() for source in owners)):
        raise ValueError("generated map must name the generated pages and their owning sources")

    rules = {*sources["covered"], *sources["ignored"]}
    for key in MAPPINGS:
        rules.update(rule for entries in sources[key].values() for rule in entries)
    for rule in sorted(rules):
        path = root / rule
        if not path.resolve().is_relative_to(root) or not (path.is_dir() if rule.endswith("/") else path.is_file()):
            raise ValueError(f"missing or out-of-repository source: {rule}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="origin/main", help="comparison revision (default: origin/main)")
    parser.add_argument("--site", type=Path, default=Path("docs/site"), help="site path relative to repo root")
    parser.add_argument("--check-map", action="store_true", help="validate page and source coverage")
    args = parser.parse_args()
    try:
        root = Path(git(Path(__file__).resolve().parent, "rev-parse", "--show-toplevel").strip()).resolve()
        site = (root / args.site).resolve()
        if args.site.is_absolute() or not site.is_relative_to(root):
            raise ValueError("--site must be relative to the repository")
        sources = load_sources(site / "sources.json")
        if args.check_map:
            check_map(root, site, sources)
            print("Docs source map matches the site and its sources.")
        else:
            reported = list(impact(changed_paths(root, args.base), sources))
            if not reported:
                print("No matching docs changes. Check user-visible changes before deciding no update is needed.")
            for label, name, affected in reported:
                print(f"{label:14} {name}" + (f": {', '.join(affected)}" if affected else ""))
    except (KeyError, OSError, TypeError, ValueError) as error:
        print(f"Docs impact: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
