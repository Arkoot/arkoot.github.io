#!/usr/bin/env python3
"""Decides what may happen to an automatic tax update. Standard library only.

Usage: python scripts/tax_gate.py OLD_DIR NEW_DIR [--tests-failed]
Prints one word (also written to $GITHUB_OUTPUT as decision=...) and the reasons:
  none    nothing changed
  auto    only figures changed, by a believable amount, each with an official source, and all tests pass
  review  anything else that is still inside the tax files: a person must look at it
Exits 1 when files outside the tax calculators changed or a file is broken.
"""
import json
import os
import re
import sys

old, new = sys.argv[1], sys.argv[2]
failed = "--tests-failed" in sys.argv
OFFICIAL = re.compile(r"^https://([\w-]+\.)*(gov\.in|nic\.in|nhai\.org|irs\.gov|ssa\.gov|congress\.gov|federalregister\.gov|govinfo\.gov|treasury\.gov)(/|$)")
NUM = re.compile(r"(?:\d{1,3}(?:,\d{2,3})+(?!\d)|\d+)(?:\.\d+)?(?:e\d+)?")
reasons, broken = [], []


def read(base, rel):
    with open(os.path.join(base, rel), encoding="utf-8") as f:
        return f.read()


def value(s):
    return float(s.replace(",", ""))


def compare(name, a, b):
    """Only numbers may differ, and no number may jump by more than half or double."""
    if NUM.sub("0", a) != NUM.sub("0", b):
        reasons.append(f"{name}: wording or logic changed, not only figures")
        return
    for x, y in zip(NUM.findall(a), NUM.findall(b)):
        if x != y and not (value(x) and 0.5 <= value(y) / value(x) <= 2):
            reasons.append(f"{name}: {x} became {y}, a large change")


tools_old, tools_new = json.loads(read(old, "tools.json")), json.loads(read(new, "tools.json"))
index_old, index_new = ({t["slug"]: t for t in d} for d in (tools_old, tools_new))
tax = sorted(s for s, t in index_old.items() if t["category"] == "Tax")
if list(index_old) != list(index_new) or len(tools_old) != len(tools_new):
    broken.append("tools.json: the list of tools changed")
changed = []
for slug in index_old:
    a, b = index_old[slug], index_new.get(slug)
    if a != b:
        if slug not in tax or b is None or any(a.get(k) != b.get(k) for k in ("slug", "name", "category", "added")):
            broken.append(f"tools.json: {slug} may not be changed")
            continue
        changed.append(slug)
        compare(f"tools.json {slug}", json.dumps(a, ensure_ascii=False), json.dumps(b, ensure_ascii=False))
for slug in tax:
    a, b = read(old, f"tools/{slug}.html"), read(new, f"tools/{slug}.html")
    if a != b:
        changed.append(slug)
        compare(f"tools/{slug}.html", a, b)
log_old, log_new = (json.loads(read(d, "tax-changes.json"))["changes"] for d in (old, new))
tests_changed = json.loads(read(old, "scripts/tax_tests.json")) != json.loads(read(new, "scripts/tax_tests.json"))
if changed or tests_changed or log_old != log_new:
    entries = log_new[: len(log_new) - len(log_old)]
    if log_new[len(entries):] != log_old:
        broken.append("tax-changes.json: old entries may not be changed")
    if changed and not entries:
        reasons.append("tax-changes.json: no entry explains the change")
    logged = set()
    for e in entries:
        if not (isinstance(e, dict) and set(e) == {"date", "tools", "what", "old", "new", "effective", "source"}
                and all(isinstance(e[k], str) and e[k].strip() and not re.search(r"[<>@`]", e[k]) for k in e if k != "tools")
                and isinstance(e["tools"], list) and set(e["tools"]) <= set(tax)):
            broken.append("tax-changes.json: badly formed entry")
            continue
        logged |= set(e["tools"])
        if not OFFICIAL.match(e["source"]):
            reasons.append(f"tax-changes.json: not an official source: {e['source']}")
    for slug in sorted(set(changed) - logged):
        reasons.append(f"tax-changes.json: nothing logged for {slug}")
    if tests_changed and not changed:
        reasons.append("the expected answers changed but no calculator did")
    if failed:
        reasons.append("the known-answer tests do not pass")
    decision = "review" if reasons else "auto"
else:
    decision = "none"
if broken:
    print("REJECTED:\n  - " + "\n  - ".join(broken), file=sys.stderr)
    sys.exit(1)
print(decision)
for r in reasons:
    print("- " + r)
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        f.write(f"decision={decision}\nchanged={' '.join(sorted(set(changed)))}\n")
