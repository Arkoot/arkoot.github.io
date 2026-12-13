#!/usr/bin/env python3
"""Move validated staged utils into the project.

Usage: python scripts/promote.py <slug> [<slug> ...]
For each slug: staging/<slug>/<slug>.html -> tools/, entry.json appended to tools.json,
backlog.json status set to "done" (if the slug is listed), staging/<slug> removed.
"""
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


for slug in sys.argv[1:]:
    stage = os.path.join(ROOT, "staging", slug)
    with open(os.path.join(stage, "entry.json"), encoding="utf-8") as f:
        entry = json.load(f)
    shutil.move(os.path.join(stage, slug + ".html"), os.path.join(ROOT, "tools", slug + ".html"))
    text = read("tools.json").rstrip()
    assert text.endswith("]")
    body = json.dumps(entry, ensure_ascii=False, indent=2).replace("\n", "\n  ")
    text = text[:-1].rstrip() + ",\n  " + body + "\n]\n"
    with open(os.path.join(ROOT, "tools.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    backlog = json.loads(read("backlog.json"))
    for item in backlog:
        if item["slug"] == slug:
            item["status"] = "done"
    with open(os.path.join(ROOT, "backlog.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(i, ensure_ascii=False) for i in backlog) + "\n]\n")
    shutil.rmtree(stage)
    print("promoted", slug)
