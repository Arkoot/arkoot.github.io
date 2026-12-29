#!/usr/bin/env python3
"""Decide whether the scheduled agent should run now. Used by .github/workflows/agent.yml.

Rules (from agent-budget.json):
  - at most max_runs_per_day runs per rolling 24 hours, where a run "counts" when it pushed a commit
    authored by 'utils-agent' or 'claude[bot]' or when the workflow run failed (failed runs still cost tokens);
  - at least min_hours_between_runs since the last agent commit.
Set env FORCE=true to skip the checks (manual testing).
Writes run=true|false and a reason to $GITHUB_OUTPUT and prints them. Standard library only.
"""
import datetime
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def sh(cmd):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    return r.returncode, r.stdout.strip(), r.stderr.strip()


def emit(run, reason):
    print(f"gate: run={run} ({reason})")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"run={'true' if run else 'false'}\nreason={reason}\n")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(f"**Gate:** {'run' if run else 'skip'} - {reason}\n\n")


with open(os.path.join(ROOT, "agent-budget.json"), encoding="utf-8") as f:
    cfg = json.load(f)
max_runs = int(cfg.get("max_runs_per_day", 4))
min_gap = float(cfg.get("min_hours_between_runs", 1))

if os.environ.get("FORCE", "").lower() == "true":
    emit(True, "forced by manual input")
    sys.exit(0)

now = datetime.datetime.now(datetime.timezone.utc)

# 1) agent commits in the last 24h (each successful run makes exactly one)
code, out, _ = sh(["git", "log", "--since=24.hours", "--fixed-strings", "--author=utils-agent", "--author=claude[bot]", "--format=%ct"])
stamps = [int(x) for x in out.split()] if code == 0 and out else []

# 2) failed runs in the last 24h (best effort: needs the GitHub CLI and a token)
failed = 0
code, out, _ = sh(["gh", "run", "list", "--workflow", "agent.yml", "--limit", "60", "--json",
                   "createdAt,conclusion,databaseId"])
if code == 0 and out:
    me = os.environ.get("GITHUB_RUN_ID", "")
    for r in json.loads(out):
        if str(r["databaseId"]) == me or r.get("conclusion") != "failure":
            continue
        created = datetime.datetime.fromisoformat(r["createdAt"].replace("Z", "+00:00"))
        if (now - created).total_seconds() < 86400:
            failed += 1

used = len(stamps) + failed
if used >= max_runs:
    emit(False, f"daily cap reached: {len(stamps)} shipped + {failed} failed in 24h (max {max_runs})")
    sys.exit(0)
if stamps:
    hours = (now.timestamp() - max(stamps)) / 3600
    if hours < min_gap:
        emit(False, f"last agent commit was {hours:.1f}h ago (minimum gap {min_gap}h)")
        sys.exit(0)
emit(True, f"{used} of {max_runs} runs used in the last 24h")
