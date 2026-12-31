#!/usr/bin/env python3
"""Sets "updated" to today in tools.json for the given slugs (used for the sitemap). Leaves all other text as it is."""
import datetime
import json
import os
import re
import sys

path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools.json")
with open(path, encoding="utf-8") as f:
    text = f.read()
today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
for slug in sys.argv[1:]:
    start = text.index(f'"slug": "{slug}"')
    nxt = text.find('"slug": "', start + 10)
    end = nxt if nxt > 0 else len(text)
    part = re.sub(r',\s*"updated": "[^"]*"', "", text[start:end])
    part = re.sub(r'(\s*)("added": "[^"]*")', lambda m: f'{m[1]}{m[2]},{m[1]}"updated": "{today}"', part, count=1)
    text = text[:start] + part + text[end:]
assert all(t.get("updated") == today for t in json.loads(text) if t["slug"] in sys.argv[1:])
with open(path, "w", encoding="utf-8", newline="\n") as f:
    f.write(text)
