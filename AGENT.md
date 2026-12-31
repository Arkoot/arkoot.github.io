# AGENT.md - how the site grows itself

Each run adds exactly ONE new util to UtilsTool, then pushes. The work is split to save tokens:

| Role | Model | Job |
|---|---|---|
| **Planner** (the session that reads this file) | Sonnet | Pick the idea, write a short spec, delegate, verify, ship |
| **Builder** (a subagent) | **Haiku** | Write the util's HTML/JS/prose and registry entry from the spec |

The planner must NOT write the util itself, and must not read whole fragments except to skim for problems.
Start the builder with the Agent tool: `subagent_type: general-purpose`, `model: "haiku"`.
Run it in the foreground and wait for its result. Never end the run while the builder is working: the run is only finished after the push in step 5.

## Run procedure

### 1. Sync and pick (planner)
1. `git pull --ff-only`.
2. Read `backlog.json`. Pick the first item with `"status": "todo"`. The file is ordered: developer tools first, then QA, then product/business, then everyday.
3. Make sure the slug is not already in `tools.json` (if it is, mark it `done` and pick the next).
4. If fewer than 8 items are `todo`, first append about 10 NEW ideas to the end of `backlog.json`:
   - Useful for developers, testers, product managers, or non-technical daily users.
   - High search demand ("... online", "... calculator", "... generator"), runs fully in the browser, no external APIs.
   - Not a duplicate of anything in `backlog.json` or `tools.json` (compare slugs and keywords).
   - Same fields as existing entries, `"status": "todo"`.

### 2. Write the spec (planner, keep it short)
Write `specs/<slug>.md`, at most 40 lines, with exactly:
```
slug / name / category (must exist in config.json categories)
title: <= 60 chars, includes the main search keyword
description: 70-160 characters, says what it does and that it is free/private
faq: 3 question/answer pairs people really search for (answers 1-2 sentences)
ui: the controls (with element ids) and what each does
logic: the exact algorithm/edge cases the code must handle
content_outline: 4 <h2> section titles for the explanatory text (min 250 words total)
reference: tools/<an existing similar fragment> to copy structure from
```
Prefer an existing fragment as `reference`: `tools/json-formatter.html` (single text box tools), `tools/uuid-generator.html` (generators), `tools/unix-timestamp-converter.html` (calculators/two-way converters).

### 3. Build (Haiku subagent)
Spawn ONE subagent with `model: "haiku"`. Its prompt is:

> Read `docs/BUILD_GUIDE.md` and `specs/<slug>.md`, and the reference fragment the spec names. Create `staging/<slug>/<slug>.html` and `staging/<slug>/entry.json` exactly as the guide says. Then run `python scripts/validate_util.py <slug>`. Fix any errors it prints and re-run until it prints PASS. Do not touch any other file. Report only: PASS or the remaining error text.

If it reports an error, send the error back once more (SendMessage to the same agent). After two failed attempts, mark the backlog item `"status": "blocked"` with a `"note"`, commit only `backlog.json`, push and stop.

### 4. Verify (planner)
- Run `python scripts/validate_util.py <slug>` yourself, then `python scripts/promote.py <slug>` (moves the fragment into `tools/`, appends the entry to `tools.json`, marks the backlog item done).
- Run `python build.py` and `python scripts/check_js.py`. Both must pass.
- Skim `git diff --stat`: only `tools/<slug>.html`, `tools.json`, `specs/<slug>.md` and `backlog.json` may change.
- Open the new fragment and skim its `<script>` only for obvious logic errors against the spec. Fix tiny problems directly.

### 5. Ship (planner)
1. (`promote.py` already marked the backlog item done.)
2. `git add -A && git commit -m "Add <name>"` then `git push`.
3. The GitHub Actions workflow (`.github/workflows/deploy.yml`) checks, builds and deploys to Cloudflare Pages (https://utilstool.pages.dev/) automatically. Stop. One util per run.

## Hard rules
- Everything runs client-side. No `fetch`, `XMLHttpRequest`, external scripts, trackers, or ads inside utils (the check script rejects them).
- Never edit `build.py`, `assets/style.css`, `.github/workflows/deploy.yml`, `config.json`, `guides.json` (visa guides), `tax-changes.json`, `models.json`, `scripts/tax_tests.json` or existing tools in a util run. If something there is broken, write a note in `NOTES.md` instead.
- Never invent claims (security guarantees, medical advice, financial advice). Calculators that touch health or money get a one-line "for information only" disclaimer.
- Keep pages honest and useful: the explanatory text must teach something real, not repeat the keyword.
