#!/usr/bin/env python3
"""Checks guides.json: structure, text only (no HTML), official https sources, sane sizes. Standard library only.

Usage: python scripts/check_guides.py [old-guides.json]
With an old file it also requires the same guides and the same source and community links, so an automatic
update can change facts but can never add a link. Exit code 1 on any problem.
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OFFICIAL = re.compile(r"^https://([\w-]+\.)*(gov\.uk|state\.gov|usembassy\.gov|usvisa-info\.com|dhs\.gov|ice\.gov|canada\.ca|europa\.eu|gov\.au|go\.jp|vfsglobal\.com|gov\.in)(/|$)")
KEYS = {"slug": str, "name": str, "country": str, "title": str, "description": str, "checked": str, "intro": list, "facts": list,
        "steps": list, "documents": list, "mistakes": list, "faq": list, "sources": list, "community": list}
bad = []


def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, list):
        for i in x:
            yield from strings(i)
    elif isinstance(x, dict):
        for i in x.values():
            yield from strings(i)


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)["guides"]


guides = load(os.path.join(ROOT, "guides.json"))
for g in guides:
    s = g.get("slug", "?")
    for k, t in KEYS.items():
        if not isinstance(g.get(k), t) or not g[k]:
            bad.append(f"{s}: {k} is missing or has the wrong type")
    if set(g) - set(KEYS) - {"form"}:
        bad.append(f"{s}: unknown keys {set(g) - set(KEYS)}")
    if bad:
        continue
    if not re.fullmatch(r"[a-z0-9-]+", s):
        bad.append(f"{s}: bad slug")
    try:
        if datetime.date.fromisoformat(g["checked"]) > datetime.date.today() + datetime.timedelta(days=1):
            bad.append(f"{s}: checked date is in the future")
    except ValueError:
        bad.append(f"{s}: checked must be YYYY-MM-DD")
    for k in ("facts", "steps", "faq", "sources", "community", "form"):
        for row in g.get(k, []):
            if not (isinstance(row, list) and len(row) == 2 and all(isinstance(c, str) and c.strip() for c in row)):
                bad.append(f"{s}: each {k} entry must be two texts: {row}")
    for row in g["documents"]:
        if not (isinstance(row, list) and len(row) == 2 and isinstance(row[0], str) and isinstance(row[1], list) and row[1]):
            bad.append(f"{s}: bad documents entry")
    if len(g["title"]) > 60 or not 70 <= len(g["description"]) <= 160:
        bad.append(f"{s}: title or description length")
    for t in strings(g):
        if len(t) > 900 or re.search(r"[<>]|javascript:", t):
            bad.append(f"{s}: too long or contains markup: {t[:60]}")
    for name, link in [r for r in g["sources"] if len(r) == 2]:
        if not OFFICIAL.match(link):
            bad.append(f"{s}: not an official source: {link}")
    for name, link in [r for r in g["community"] if len(r) == 2]:
        if not re.match(r"^https://www\.reddit\.com/r/\w+/$", link):
            bad.append(f"{s}: community links must be a subreddit: {link}")
    for k in set(KEYS) - {"sources", "community"}:
        for t in strings(g[k]):
            if "http" in t:
                bad.append(f"{s}: links belong in sources: {t[:60]}")
if len(sys.argv) > 1:
    old = {g["slug"]: g for g in load(sys.argv[1])}
    new = {g["slug"]: g for g in guides}
    if set(old) != set(new):
        bad.append("the set of guides changed")
    for s in set(old) & set(new):
        for k in ("sources", "community", "name", "country"):
            if old[s][k] != new[s][k]:
                bad.append(f"{s}: {k} must not change in an automatic update")
if bad:
    print("GUIDES FAILED:\n  - " + "\n  - ".join(bad), file=sys.stderr)
    sys.exit(1)
print(f"Checked {len(guides)} guides - OK")
