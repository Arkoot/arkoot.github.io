slug: regex-tester
name: Regex Tester
category: Developer
title: Regex Tester Online - Test JavaScript Regular Expressions
description: Test regular expressions online with live match highlighting, capture groups and flags. Free JavaScript regex tester that runs privately in your browser.
faq:
- q: Which regex flavor does this tester use?
  a: It uses the JavaScript (ECMAScript) regular expression engine built into your browser, so patterns behave exactly as they do in JavaScript and Node.js.
- q: What do the regex flags g, i, m, s and u do?
  a: g finds all matches, i ignores case, m makes ^ and $ match at line breaks, s lets . match newlines, and u enables full Unicode support.
- q: Why does my pattern match nothing?
  a: Common causes are a missing g flag when expecting several matches, forgetting to escape special characters such as . or ( with a backslash, and anchors ^ and $ without the m flag on multi-line text.
ui:
- input#pattern (text): the pattern without slashes, monospace
- checkboxes: id flag-g (checked by default), flag-i, flag-m, flag-s, flag-u
- textarea#text: test text
- div#highlight: read-only view of the test text with matches wrapped in <mark> (escape HTML first!)
- div#matches: list of matches: index, matched text, start position, and numbered/named capture groups
- div#status.status: "N matches" or the regex error message
- button#sample: fills a sample pattern (\b[\w.+-]+@[\w-]+\.[\w.]+\b) and sample text containing emails
logic:
- Rebuild on every input/change event. Empty pattern: clear output, show a hint.
- Build RegExp(pattern, flags) inside try/catch; on error show message with status err.
- Always run with the g flag internally via matchAll (or exec loop) so all matches are listed; if the user unchecks g, show only the first match.
- Guard zero-length matches: advance lastIndex to avoid infinite loops. Cap output at 1000 matches and say so.
- Escape &, <, >, quotes in any text inserted with innerHTML.
content_outline:
- How to test a regular expression
- Regex flags explained
- Common regex patterns (email-like, digits, whitespace, word boundaries, groups)
- Tips for writing readable regexes and avoiding catastrophic backtracking
reference: tools/json-formatter.html
