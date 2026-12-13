slug: text-diff-checker
name: Text Diff Checker
category: Developer
title: Text Diff Checker - Compare Two Texts Online
description: Compare two texts and see added, removed and unchanged lines highlighted side by side. Free online diff checker that runs privately in your browser.
faq:
- q: How does the diff checker compare text?
  a: It splits both texts into lines and finds the longest common sequence of lines, then marks lines only in the original as removed and lines only in the changed text as added.
- q: Can I ignore whitespace or letter case?
  a: Yes. Tick the options to ignore case, leading and trailing spaces, or all whitespace differences before comparing.
- q: Is my text uploaded anywhere?
  a: No. The comparison runs entirely in your browser, so confidential code and documents never leave your device.
ui:
- textarea#a (original) and textarea#b (changed), side by side labels "Original" and "Changed"
- checkboxes: id ignore-case, ignore-space (trim each line and collapse inner spaces)
- button#compare.primary, button#swap, button#clear
- div#summary.status: "N added, M removed, K unchanged" or "The texts are identical."
- div#result: a table or divs, one row per diff line with a +/- marker; added rows green background, removed red (use inline style background rgba so it works in dark mode), unchanged normal. Show line numbers for both sides.
logic:
- Line-based LCS diff (dynamic programming table is fine; if lines product > 4,000,000 show an error asking for smaller inputs).
- Normalize per options for comparison only, but display original line text.
- Escape HTML (textContent, never innerHTML with raw text).
- Empty both: hint. Identical: say so.
content_outline:
- How to compare two texts
- How a diff works (LCS in plain words)
- Common uses (code review, config changes, contract edits, proofreading)
- Tips for cleaner comparisons (normalize line endings, ignore whitespace)
reference: tools/json-formatter.html
