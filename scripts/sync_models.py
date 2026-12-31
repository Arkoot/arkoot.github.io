#!/usr/bin/env python3
"""Checks models.json and copies it into the tools that use it. Standard library only.

  python scripts/sync_models.py                  write the data into tools/llm-model-picker.html
  python scripts/sync_models.py --check          fail when the tool is out of date (used by the deploy)
  python scripts/sync_models.py --compare OLD    also check an automatic update: known models may change only
                                                 in price and limits, and at most 4 new models may be added
"""
import datetime
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOL = os.path.join(ROOT, "tools", "llm-model-picker.html")
if "--file" in sys.argv:
    TOOL = sys.argv[sys.argv.index("--file") + 1]
OFFICIAL = re.compile(r"^https://(developers\.openai\.com|platform\.claude\.com|aistudio\.google\.com|ai\.google\.dev|docs\.grok\.com|docs\.x\.ai|docs\.mistral\.ai|api-docs\.deepseek\.com)/")
bad = []


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


data = load(os.path.join(ROOT, "models.json"))
models = data["models"]
old = None
if "--compare" in sys.argv:
    old = {m["name"]: m for m in load(sys.argv[sys.argv.index("--compare") + 1])["models"]}
    # Ratings of new models never come from the AI: update_ratings.py looks them up by the exact name.
    for m in models:
        if m.get("name") not in old:
            m.update(match=re.escape(m.get("name", "?")).replace("\\ ", " ") + r"(?= \(|$)", chat=None, code=None)
num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0
for m in models:
    n = m.get("name", "?")
    if set(m) != {"name", "company", "price", "long", "context", "image", "open", "note", "match", "source", "chat", "code"}:
        bad.append(f"{n}: wrong fields")
        continue
    if not re.fullmatch(r"[\w .\-]{2,40}", n) or not re.fullmatch(r"[\w .]{2,20}", m["company"]) or not re.fullmatch(r"[\w .,%\-]{0,120}", m["note"]):
        bad.append(f"{n}: unexpected characters")
    for part in [m["price"]] + ([m["long"]] if m["long"] else []):
        if not (num(part["input"]) and num(part["output"]) and num(part["cached"]) and part["cached"] <= part["input"] and part["output"] < 1000):
            bad.append(f"{n}: price looks wrong")
    if m["long"] and not num(m["long"]["over"]):
        bad.append(f"{n}: long price needs a limit")
    if not (isinstance(m["context"], int) and 4000 <= m["context"] <= 20000000):
        bad.append(f"{n}: context looks wrong")
    if not OFFICIAL.match(m["source"]):
        bad.append(f"{n}: not an official source")
if len({m["name"] for m in models}) != len(models) or len(models) < 5:
    bad.append("duplicate or missing models")
for d in [data["prices_checked"], *data["ratings_date"].values()]:
    datetime.date.fromisoformat(d)
if old is not None:
    added = [m for m in models if m["name"] not in old]
    if set(old) - {m["name"] for m in models}:
        bad.append("models were removed")
    if len(added) > 4:
        bad.append("more than 4 new models at once")
    if {m["company"] for m in added} - {m["company"] for m in old.values()}:
        bad.append("a new model is from a company that is not listed yet")
    for m in models:
        o = old.get(m["name"], m)
        if any(o[k] != m[k] for k in ("company", "match", "source", "chat", "code")):
            bad.append(f"{m['name']}: only prices, limits, image, open and note may change")
if bad:
    sys.exit("MODELS FAILED:\n  - " + "\n  - ".join(bad))
if old is not None:
    with open(os.path.join(ROOT, "models.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1))


def compact(m):
    r = {"n": m["name"], "c": m["company"], "p": [m["price"][k] for k in ("input", "output", "cached")], "x": m["context"], "v": int(m["image"]), "w": int(m["open"])}
    if m["long"]:
        r["l"] = [m["long"][k] for k in ("over", "input", "output", "cached")]
    if m["note"]:
        r["t"] = m["note"]
    for k in ("chat", "code"):
        if m[k]:
            r[k] = m[k]["rating"]
    return json.dumps(r, ensure_ascii=False, separators=(",", ":"))


def money(v):
    return f"${v:,.4f}".rstrip("0").rstrip(".") if v < 0.1 else f"${v:,.2f}"


e = html.escape
MONTHS = "January February March April May June July August September October November December".split()
nice = lambda iso: f"{int(iso[8:])} {MONTHS[int(iso[5:7]) - 1]} {iso[:4]}"
js = f"  var DATES = {json.dumps([nice(data['prices_checked']), nice(data['ratings_date']['chat']), nice(data['ratings_date']['code'])])};\n  var MODELS = [\n    " + ",\n    ".join(map(compact, models)) + "\n  ];"
rows = "".join(
    f"<tr><td><a href=\"{e(m['source'])}\" rel=\"noopener\">{e(m['name'])}</a></td><td>{money(m['price']['input'])}</td><td>{money(m['price']['output'])}</td>"
    f"<td>{m['context'] // 1000:,}K</td><td>{m['chat']['rating'] if m['chat'] else '-'}</td><td>{m['code']['rating'] if m['code'] else '-'}</td></tr>\n" for m in models)
table = (f"<p>Prices checked on {nice(data['prices_checked'])}. Chat ratings are from {nice(data['ratings_date']['chat'])} and coding ratings from {nice(data['ratings_date']['code'])}.</p>\n"
         "<div style=\"overflow-x:auto\"><table>\n<thead><tr><th>Model</th><th>Input / 1M</th><th>Output / 1M</th><th>Context</th><th>Chat</th><th>Coding</th></tr></thead>\n<tbody>\n" + rows + "</tbody></table></div>")
with open(TOOL, encoding="utf-8") as f:
    text = f.read()
new = re.sub(r"(// MODELS START[^\n]*\n).*?( *// MODELS END)", lambda x: x[1] + js + "\n" + x[2], text, count=1, flags=re.S)
new = re.sub(r"(<!-- MODEL TABLE START -->\n).*?(<!-- MODEL TABLE END -->)", lambda x: x[1] + table + "\n" + x[2], new, count=1, flags=re.S)
if "MODELS START" not in new or "MODEL TABLE START" not in new:
    sys.exit("The markers are missing in the tool")
if "--check" in sys.argv:
    if new != text:
        sys.exit("tools/llm-model-picker.html is out of date. Run python scripts/sync_models.py")
elif new != text:
    with open(TOOL, "w", encoding="utf-8", newline="\n") as f:
        f.write(new)
print(f"Checked {len(models)} models - OK")
