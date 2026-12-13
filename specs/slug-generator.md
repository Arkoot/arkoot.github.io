slug: slug-generator
name: URL Slug Generator
category: Developer
title: URL Slug Generator - Clean SEO-Friendly Slugs
description: Turn any title into a clean, SEO-friendly URL slug. Removes accents and symbols, with options for separator and lowercase. Free in your browser.
faq:
- q: What is a URL slug?
  a: A slug is the readable last part of a web address that identifies a page, for example the "my-first-post" in example.com/blog/my-first-post.
- q: Should I use hyphens or underscores in slugs?
  a: Hyphens are recommended. Search engines treat hyphens as word separators, while underscores can join words together.
- q: How long should a slug be?
  a: Keep it short and descriptive, usually three to six words. Remove filler words such as a, the and of when they add nothing.
ui:
- textarea#in (one title per line; generates one slug per line), output textarea#out readonly
- select#sep: hyphen "-", underscore "_", dot "."
- checkboxes: #lower (checked), #stop (remove stop words: a, an, the, of, and, or, to, in, on, for, with, is, are), input[type=number]#max (max length, 0 = unlimited)
- button#copy, div#status.status
logic:
- Per line: normalize NFD and strip combining marks (accents), replace & with "and", remove apostrophes, replace any run of non-alphanumeric characters with the separator, trim separators from the ends, lowercase if checked, drop stop words if checked (only when result keeps at least one word), truncate to max at a word boundary.
- Keep Unicode letters outside Latin as is only if they survive \p{L}\p{N}; use the u flag.
- Live update on input and option change. Empty lines produce empty lines.
content_outline:
- How to create a URL slug
- What makes a good slug
- Slugs and SEO
- Examples before and after
reference: tools/text-case-converter.html
