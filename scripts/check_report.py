#!/usr/bin/env python3
"""Makes the scheduled checks show their work. Standard library only.

  python scripts/check_report.py start tax|guides|models   writes check-report.json with one empty row per fact group
  python scripts/check_report.py verify FILE        prints a table; exit 1 if rows are unfilled or fewer than half were confirmed
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAX = ["India: income tax slabs, rebate, surcharge, cess, standard deduction", "India: FAST-DS 2026 last dates, rates and fee", "India: HRA rules",
       "India: capital gains rates and exemption", "India: TDS rates and thresholds", "India: gratuity limit", "India: EPF rate and wage ceiling",
       "India: FASTag annual pass price", "US: income tax brackets and standard deduction", "US: age 65 amounts and child credit",
       "US: Social Security wage base and Medicare", "US: long-term capital gains limits"]
RESULTS = {"confirmed", "changed", "not confirmed"}
OFFICIAL = re.compile(r"^https://([\w-]+\.)*(gov\.in|nic\.in|nhai\.org|irs\.gov|ssa\.gov|congress\.gov|federalregister\.gov|govinfo\.gov|treasury\.gov|gov\.uk|state\.gov|"
                      r"usembassy\.gov|usvisa-info\.com|dhs\.gov|ice\.gov|canada\.ca|europa\.eu|gov\.au|go\.jp|vfsglobal\.com|"
                      r"openai\.com|claude\.com|anthropic\.com|aistudio\.google\.com|ai\.google\.dev|grok\.com|x\.ai|mistral\.ai|deepseek\.com)(/|$)")

if sys.argv[1] == "start":
    if sys.argv[2] == "tax":
        topics = TAX
    elif sys.argv[2] == "models":
        with open(os.path.join(ROOT, "models.json"), encoding="utf-8") as f:
            topics = [m["name"] for m in json.load(f)["models"]]
    else:
        with open(os.path.join(ROOT, "guides.json"), encoding="utf-8") as f:
            topics = [g["slug"] for g in json.load(f)["guides"]]
    with open(os.path.join(ROOT, "check-report.json"), "w", encoding="utf-8") as f:
        json.dump([{"topic": t, "result": "", "source": "", "note": ""} for t in topics], f, indent=1)
    sys.exit(0)

with open(sys.argv[2], encoding="utf-8") as f:
    rows = json.load(f)
safe = lambda s: re.sub(r"[^\w\s.,:;/%()?=&₹$€£+'-]", " ", str(s)).replace("\n", " ")[:220]
print("| Topic | Result | Official page | Note |\n|---|---|---|---|")
good, empty = 0, 0
for r in rows:
    result, source = str(r.get("result", "")), str(r.get("source", ""))
    if result not in RESULTS:
        empty += 1
    elif result != "not confirmed":
        if OFFICIAL.match(source):
            good += 1
        else:
            result = "not confirmed (no official page given)"
    print(f"| {safe(r.get('topic'))} | {safe(result) or 'not filled in'} | {safe(source)} | {safe(r.get('note'))} |")
print(f"\n{good} of {len(rows)} confirmed on official pages.")
if empty or good * 2 < len(rows):
    print("\nThis check is not good enough to rely on.")
    sys.exit(1)
