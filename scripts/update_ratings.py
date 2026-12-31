#!/usr/bin/env python3
"""Refreshes the public ratings in models.json from the LMArena leaderboard dataset (CC BY 4.0). Standard library only.

chat = "text" leaderboard with style control (LMArena's default view), code = Code Arena ("webdev"), both "overall".
For each model it takes the best-rated setting that starts with the model's "match" pattern.
Stops without saving when a known rating disappears or jumps by more than 150 points.
"""
import json
import os
import re
import sys
import time
import urllib.request

PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models.json")
API = "https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset&config=%s&split=latest&offset=%d&length=100"


def page(config, offset):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(API % (config, offset), timeout=40) as r:
                return json.load(r)
        except Exception as e:
            error = e
            time.sleep(3 * (attempt + 1))
    raise SystemExit(f"LMArena data could not be read: {error}")


def overall(config):
    """Rows come sorted by category; 'overall' rows are kept until all pages that hold them were read."""
    rows, offset, total, seen = [], 0, 1, False
    while offset < total:
        d = page(config, offset)
        total = d["num_rows_total"]
        found = [r["row"] for r in d["rows"] if r["row"]["category"] == "overall"]
        rows += found
        if seen and not found:
            break
        seen = seen or bool(found)
        offset += 100
    return rows


with open(PATH, encoding="utf-8") as f:
    data = json.load(f)
problems = []
for key, config in (("chat", "text_style_control"), ("code", "webdev")):
    rows = overall(config)
    if len(rows) < 50:
        raise SystemExit(f"Only {len(rows)} rows for {config}")
    data["ratings_date"][key] = max(r["leaderboard_publish_date"] for r in rows)
    for m in data["models"]:
        hits = [r for r in rows if re.match(m["match"], r["model_name"], re.I)]
        old = m[key]
        if not hits:
            if old:
                problems.append(f"{m['name']}: {key} rating disappeared")
            continue
        best = max(hits, key=lambda r: r["rating"])
        if old and abs(best["rating"] - old["rating"]) > 150:
            problems.append(f"{m['name']}: {key} rating jumped from {old['rating']} to {best['rating']}")
        m[key] = {"rating": round(best["rating"]), "setting": best["model_name"]}
if problems:
    sys.exit("Not saved:\n  - " + "\n  - ".join(problems))
with open(PATH, "w", encoding="utf-8", newline="\n") as f:
    f.write(json.dumps(data, ensure_ascii=False, indent=1))
print("Ratings updated:", data["ratings_date"])
