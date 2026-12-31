#!/usr/bin/env python3
"""Validate ONE staged util in isolation, so several builders can work in parallel.

Usage: python scripts/validate_util.py <slug>
Expects:  staging/<slug>/<slug>.html   (the fragment)
          staging/<slug>/entry.json    (the tools.json entry object)
Copies the project to a temp folder, adds the staged util, runs build.py and check_js.py there.
Prints PASS or the error text. Never modifies the real project.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) != 2:
    sys.exit("usage: validate_util.py <slug>")
slug = sys.argv[1]
stage = os.path.join(ROOT, "staging", slug)
frag = os.path.join(stage, slug + ".html")
entry_path = os.path.join(stage, "entry.json")
for p in (frag, entry_path):
    if not os.path.exists(p):
        sys.exit(f"FAIL: missing {os.path.relpath(p, ROOT)}")
try:
    with open(entry_path, encoding="utf-8") as f:
        entry = json.load(f)
except ValueError as e:
    sys.exit(f"FAIL: entry.json is not valid JSON: {e}")
if entry.get("slug") != slug:
    sys.exit(f"FAIL: entry.json slug must be '{slug}'")

tmp = tempfile.mkdtemp(prefix="validate_")
try:
    for d in ("assets", "pages", "tools", "scripts"):
        shutil.copytree(os.path.join(ROOT, d), os.path.join(tmp, d))
    for f in ("build.py", "config.json", "tools.json", "guides.json"):
        shutil.copy(os.path.join(ROOT, f), os.path.join(tmp, f))
    shutil.copy(frag, os.path.join(tmp, "tools", slug + ".html"))
    with open(os.path.join(tmp, "tools.json"), encoding="utf-8") as f:
        tools = [t for t in json.load(f) if t["slug"] != slug]
    tools.append(entry)
    with open(os.path.join(tmp, "tools.json"), "w", encoding="utf-8") as f:
        json.dump(tools, f, ensure_ascii=False)
    env = dict(os.environ, OUT_DIR="public", SITE_URL="https://example.com/")
    checks = [([sys.executable, "build.py"], tmp), ([sys.executable, "scripts/check_js.py"], tmp)]
    if shutil.which("node"):  # results must also reach people who use the tool through MCP
        checks.append((["node", "scripts/check_mcp_output.mjs", os.path.abspath(frag)], ROOT))
    for cmd, cwd in checks:
        r = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8")
        if r.returncode:
            print("FAIL:\n" + (r.stderr or r.stdout).strip())
            sys.exit(1)
    print("PASS")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
