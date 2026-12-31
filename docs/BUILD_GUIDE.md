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
- An optional amount that starts with an example value other than 0 (a deduction, fee, down payment or extra payment) has the attribute `data-mcp-zero` on its `<input>`. Assistants that use the tool through MCP do not see the example, so for them it counts as 0.
- Copy buttons use `navigator.clipboard.writeText(...)`.
- Output updates live when it is cheap (use `input` events), otherwise via a button.
- Text is plain and helpful; no hype, no made-up statistics.
- `python scripts/validate_util.py <slug>` must print PASS.

## When the brief is short
Some briefs give only slug, name, category, target keyword, a one-line hint and a few logic notes. Then YOU write the SEO fields, following these limits (`validate_util.py` enforces them):
- `title`: at most 60 characters, contains the target keyword, reads naturally.
- `description`: 70-160 characters, says what it does and that it is free/private/in-browser.
- `faq`: 3 questions people really search for, answers of 1-2 plain sentences.
- Fragment prose: 4 `<h2>` sections (how to use, what it is / how it works, common uses or examples, tips or pitfalls), 250+ words total, accurate and specific.
Be accurate. If you are unsure about a technical fact, leave it out rather than guess.

## Pitfall: never write a literal `</script>` inside your JavaScript
HTML ends the script block at the first `</script>` it sees, even inside a string. Write `'<\/script>'` or `'<scr' + 'ipt>'` instead, and the same for `<script>` in sample text. (A previous builder broke a whole util this way.)

## Pitfall: URLs in sample data
The check script rejects the text `http://` or `https://` anywhere inside `<script>`. Put sample inputs in HTML instead (for example a `data-sample="..."` attribute on a button, or a `<textarea>` placeholder) and read it with `getAttribute`. If your code must output a URL constant, build it as `'https:' + '//example.com'`.

## Node is available for syntax checks
`validate_util.py` finds Node automatically, so it will also catch JavaScript syntax errors. Keep all logic inside the one IIFE script.

## Charts and canvas
No chart libraries. Draw with a `<canvas>` 2D context. Set the canvas pixel size from its CSS width (`canvas.width = canvas.clientWidth * devicePixelRatio`) and redraw on input. Read theme colors with `getComputedStyle(document.documentElement).getPropertyValue('--accent')` (also `--text`, `--muted`, `--border`) so charts work in dark mode. Give every chart an `aria-label` and show the key numbers as text too.

## Numeric accuracy
For statistics, use numerically stable formulas (two-pass variance, log-gamma for big factorials) and say which formula/method you used on the page (for example "sample standard deviation, n-1"). Format results with sensible rounding and never show NaN or Infinity: show a clear message instead.
