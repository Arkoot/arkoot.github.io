# Builder guide (for the Haiku subagent)

You create ONE util from a spec. Follow this exactly; `build.py` rejects anything that does not match.

## Files you create (STAGING - never edit tools/ or tools.json directly)
1. `staging/<slug>/<slug>.html` - a body FRAGMENT (no `<html>`, `<head>`, `<body>`, and **no `<h1>`**; the build adds the title and description).
2. `staging/<slug>/entry.json` - ONE JSON object (shape below), not an array.
3. Validate with `python scripts/validate_util.py <slug>`. It prints PASS or the errors. Other builders work in parallel, so do not run `build.py` yourself and do not touch other files.

## Fragment layout (copy the reference fragment named in the spec)
```html
<div class="tool"> ...inputs, buttons, outputs... </div>

<section class="content">
<h2>How to use ...</h2> ...
<h2>...</h2> ...        <!-- 4 sections from the spec's content_outline, total >= 250 words of real prose -->
</section>

<script>
(function () {
  /* all logic here, wrapped in an IIFE, plain ES2017 JavaScript */
})();
</script>
```
- The FAQ is NOT in the fragment; it goes in `tools.json` (the build renders it).
- Use ids on every control and `document.getElementById`.
- Give a result/status line: `<div class="status" id="status" role="status" aria-live="polite"></div>` and set `className = 'status ok'` or `'status err'`.

## CSS classes available (do not add `<style>` blocks)
`.tool` panel, `.row` (flex row of controls), `.stats` + `.stat` (`<b>` value, `<span>` label), `.status ok|err`, `button.primary`, `textarea` (monospace), `input[type=text|number]`, `select`, `label`. For a table use a plain `<table>` and keep it simple.

## Rules the check script enforces
- No `fetch`, `XMLHttpRequest`, `eval`, `new Function`, `document.write`, `localStorage`, `import(`, `WebSocket`, or any `http(s)://` URL inside `<script>`.
- No `<script src=...>` at all.
- Script must pass `node --check` (when node is available).
- Fragment has 250+ words of text outside the script, at least one `<h2>`, and no `<h1>`.

## `entry.json` shape
```json
{
  "slug": "the-slug",
  "name": "Display Name",
  "title": "SEO title <= 60 chars",
  "description": "70-160 characters.",
  "category": "one of the categories in config.json",
  "added": "YYYY-MM-DD (today)",
  "faq": [ {"q": "...", "a": "..."}, {"q": "...", "a": "..."}, {"q": "...", "a": "..."} ]
}
```
Use the exact title, description, category and faq from the spec. Valid JSON only (double quotes, no trailing comma).

## Quality checklist
- Works on empty input (shows a hint, never throws).
- Handles invalid input with a clear error in the status line.
- Copy buttons use `navigator.clipboard.writeText(...)`.
- Output updates live when it is cheap (use `input` events), otherwise via a button.
- Text is plain and helpful; no hype, no made-up statistics.
- `python scripts/validate_util.py <slug>` must print PASS.
