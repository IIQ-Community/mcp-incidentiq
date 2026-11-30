#!/usr/bin/env python3
"""Guard the docs site where it is built (.github/workflows/docs.yml), so a green build means a correct site.

  --config     before the build: zensical.toml keeps Zensical's link validation on, builds docs/ into site/,
               excludes only docs/branding Markdown, lists only pages that exist, and docs/plans/ is untracked.
  --selftest   with the installed Zensical: `build --strict` must fail on a missing page and on a missing
               anchor, and must not publish an excluded branding page, so a version bump cannot weaken it.
  --inventory  after the build: site/ holds exactly 404.html, index.html and <page>/index.html for each other
               nav entry, so no unlisted or excluded page is uploaded.

Stdlib only (Python 3.11+ for tomllib). Each problem is printed as one GitHub `::error::` line; exit 1 if any.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = "zensical.toml"
DOCS_DIR = "docs"
SITE_DIR = "site"
EXCLUDE_DOCS = "branding/**/*.md"


def load_project(root: Path) -> dict:
    with (root / CONFIG).open("rb") as handle:
        return tomllib.load(handle).get("project", {})


def check_config(root: Path) -> list[str]:
    project = load_project(root)
    errors = []
    if "validation" in project:
        errors.append(f"{CONFIG}: remove [project.validation]; the site relies on Zensical's default link checks")
    if project.get("docs_dir") != DOCS_DIR or project.get("site_dir") != SITE_DIR:
        errors.append(f'{CONFIG}: docs_dir must be "{DOCS_DIR}" and site_dir "{SITE_DIR}"')
    if project.get("exclude_docs") != EXCLUDE_DOCS:
        errors.append(f'{CONFIG}: exclude_docs must be exactly "{EXCLUDE_DOCS}"')
    nav = project.get("nav")
    if not isinstance(nav, list) or not all(isinstance(entry, str) for entry in nav):
        errors.append(f"{CONFIG}: nav must be a list of page paths")
    else:
        errors += [
            f"{CONFIG}: nav entry {entry} is not a file under {DOCS_DIR}/"
            for entry in nav
            if not (root / DOCS_DIR / entry).is_file()
        ]
    tracked = subprocess.run(
        ["git", "ls-files", f"{DOCS_DIR}/plans"], cwd=root, capture_output=True, text=True, check=True
    ).stdout.split()
    errors += [f"{path}: docs/plans/ is local workflow state and must not be tracked" for path in tracked]
    return errors


def expected_pages(nav: list[str]) -> set[str]:
    pages = {"404.html", "index.html"}
    for entry in nav:
        if entry != "index.md":
            pages.add(f"{entry.removesuffix('.md')}/index.html")
    return pages


def check_inventory(root: Path) -> list[str]:
    site = root / SITE_DIR
    if not site.is_dir():
        return [f"{SITE_DIR}/ does not exist; run the build first"]
    actual = {path.relative_to(site).as_posix() for path in site.rglob("*.html")}
    expected = expected_pages(load_project(root).get("nav", []))
    return [f"{SITE_DIR}/{page}: published but not in the nav" for page in sorted(actual - expected)] + [
        f"{SITE_DIR}/{page}: in the nav but not built" for page in sorted(expected - actual)
    ]


def build(project: Path) -> tuple[int, set[str]]:
    result = subprocess.run(
        ["zensical", "build", "--strict", "--clean", "--config-file", CONFIG],
        cwd=project,
        capture_output=True,
        text=True,
        check=False,
    )
    site = project / SITE_DIR
    pages = {path.relative_to(site).as_posix() for path in site.rglob("*.html")} if site.is_dir() else set()
    return result.returncode, pages


def fixture(base: str, files: dict[str, str]) -> Path:
    project = Path(tempfile.mkdtemp(prefix="docs-selftest-", dir=base))
    config = (
        f'[project]\nsite_name = "selftest"\ndocs_dir = "{DOCS_DIR}"\nsite_dir = "{SITE_DIR}"\n'
        f'exclude_docs = "{EXCLUDE_DOCS}"\nnav = ["index.md", "guide.md"]\n'
    )
    (project / CONFIG).write_text(config)
    for name, text in {"guide.md": "# Guide\n\n## Real\n", **files}.items():
        path = project / DOCS_DIR / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
    return project


def selftest() -> list[str]:
    errors = []
    with tempfile.TemporaryDirectory() as base:
        errors += selftest_in(base)
    return errors


def selftest_in(base: str) -> list[str]:
    errors = []
    code, pages = build(
        fixture(base, {"index.md": "# Home\n\n[ok](guide.md#real)\n", "branding/README.md": "# B\n"})
    )
    if code != 0:
        errors.append("selftest: a valid fixture failed `zensical build --strict`")
    if any(page.startswith("branding/") for page in pages):
        errors.append(f'selftest: exclude_docs "{EXCLUDE_DOCS}" did not stop a branding page being published')
    for case, link in (("missing page", "missing.md"), ("missing anchor", "guide.md#nope")):
        code, _ = build(fixture(base, {"index.md": f"# Home\n\n[x]({link})\n"}))
        if code == 0:
            errors.append(f"selftest: `zensical build --strict` passed a link to a {case}")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--config", action="store_true")
    parser.add_argument("--selftest", action="store_true")
    parser.add_argument("--inventory", action="store_true")
    args = parser.parse_args()
    if not (args.config or args.selftest or args.inventory):
        parser.error("choose at least one of --config, --selftest, --inventory")
    errors = []
    if args.config:
        errors += check_config(ROOT)
    if args.selftest:
        errors += selftest()
    if args.inventory:
        errors += check_inventory(ROOT)
    for error in errors:
        print(f"::error::{error}")
    if not errors:
        print("docs site checks passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
