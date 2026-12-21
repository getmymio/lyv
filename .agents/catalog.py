"""Find local Codex skills, rebuild the Markdown index or check the pinned files."""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
lock = json.loads((root / "skills.lock.json").read_text("utf-8"))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("words", nargs="*", help="search names, categories and descriptions")
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--check", action="store_true", help="verify all files and index links")
mode.add_argument("--index", action="store_true", help="refresh INDEX.md from the lock and skill menus")
mode.add_argument("--explicit", action="store_true", help="only show skills invoked by name")
args = parser.parse_args()
if args.words and (args.check or args.index):
    parser.error("Search terms are only available in list mode.")
if not sys.stdout.isatty():
    sys.stdout.reconfigure(encoding="utf-8")


def checksum(path):
    data = path.read_bytes()
    if b"\0" not in data:
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def normalized(value):
    return re.sub(r"[-_./$]+", " ", value.casefold()).strip()


def description(text):
    # Support the single-line and folded frontmatter used in these collections.
    front = text.split("\n---", 1)[0]
    result = re.search(r"^description: *(.*(?:\n[ \t]+.*)*)", front, re.M)
    return " ".join(result[1].strip(' ">-').split()) if result else ""


def group_label(category):
    return {"3d": "3D", "ui": "UI", "mac-development": "Mac development"}.get(
        category, category.replace("-", " ").capitalize()
    )


def markdown(groups):
    lines = [
        "# Project skill index", "",
        f"Browse {sum(map(len, groups.values()))} skills by task. Select a name to read its instructions. "
        "Use the name with `$` in Codex. **On request** marks skills that require an explicit invocation.", "",
        "[Project guide](README.md) · [Task routing](../AGENTS.md) · [Source revisions](skills.lock.json)", "",
        "Search descriptions from the project root with `python -B .agents/catalog.py animation`.", ""
    ]
    for group, rows in groups.items():
        anchor = re.sub("[^a-z0-9]+", "-", group.lower()).strip("-")
        lines.append(f"- [{group} ({len(rows)})](#{anchor})")
    for group, rows in groups.items():
        anchor = re.sub("[^a-z0-9]+", "-", group.lower()).strip("-")
        lines.extend(["", f'<a id="{anchor}"></a>', "", "## " + group, ""])
        for name, path, summary, explicit in rows:
            flag = " **On request**" if explicit else ""
            summary = summary.replace("<", "&lt;").replace(">", "&gt;")
            lines.append(f"- [`${name}`]({path}/SKILL.md){flag} — {summary}")
    return "\n".join(lines) + "\n"


errors = []
expected = set()
seen = set()
groups = {}
manual = set(lock["explicit"])
terms = normalized(" ".join(args.words)).split()
for source in lock["sources"]:
    if args.check:
        print(f'{source["group"]} ({len(source["skills"])})  {source["revision"][:12]}')
    for name in source["skills"]:
        if name in seen:
            errors.append(f"Duplicate skill {name}")
        seen.add(name)
        category = lock["categories"].get(name)
        path = f"skills/mengto/{category}/{name}" if category else f"skills/{name}"
        group = source["group"] + (" / " + group_label(category) if category else "")
        expected.add(path)
        explicit = name in manual
        if args.explicit and not explicit:
            continue
        skill = root / path / "SKILL.md"
        policy = root / path / "agents/openai.yaml"
        if not skill.is_file() or not policy.is_file():
            errors.append(f"Missing skill or menu metadata in {path}")
            continue
        menu = policy.read_text("utf-8")
        if ("allow_implicit_invocation: false" in menu) != explicit:
            errors.append(f"Invocation policy mismatch for {name}")
        short = re.search(r"^\s*short_description:\s*(.+)", menu, re.M)
        summary = short[1].strip().strip('"') if short else ""
        if terms:
            text = normalized(" ".join([group, name, summary, description(skill.read_text("utf-8"))]))
            if not all(term in text for term in terms):
                continue
        groups.setdefault(group, []).append((name, path, summary, explicit))

if args.check:
    found = {p.parent.relative_to(root).as_posix() for p in (root / "skills").rglob("SKILL.md")}
    for name in sorted(found ^ expected):
        errors.append(f"Unexpected or missing skill {name}")
    for name in sorted(manual - seen):
        errors.append(f"Unknown manual skill {name}")
    for rel, digest in lock["files"].items():
        path = root / rel
        if not path.is_file():
            errors.append(f"Missing {rel}")
        elif checksum(path) != digest:
            errors.append(f"Changed {rel}")
    index = root / "INDEX.md"
    if not index.exists() or index.read_text("utf-8") != markdown(groups):
        errors.append("Refresh INDEX.md with --index after checking the sources.")
if errors:
    raise SystemExit("\n".join(errors))
if args.check:
    print(f'Checked {len(expected)} skills and {len(lock["files"])} packaged files.')
elif args.index:
    (root / "INDEX.md").write_bytes(markdown(groups).encode("utf-8"))
    print(f"Indexed {len(seen)} skills.")
else:
    for group, rows in groups.items():
        print(f"{group} ({len(rows)})")
        for name, path, summary, explicit in rows:
            flag = " (on request)" if explicit else ""
            print(f"  ${name}{flag}  {summary}")
    print(f"{sum(map(len, groups.values()))} matching skills.")
