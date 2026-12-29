slug: lorem-ipsum-generator
name: Lorem Ipsum Generator
category: Generators
title: Lorem Ipsum Generator - Free Placeholder Text Online
description: Generate lorem ipsum placeholder text as paragraphs, sentences or words. Free, runs in your browser, nothing is uploaded or stored.
faq:
- Q: What is lorem ipsum? A: It is scrambled Latin-style filler text used to show how a layout looks before real copy exists.
- Q: Is lorem ipsum real Latin? A: It derives from a work by Cicero (45 BC) but has been altered so it is mostly meaningless.
- Q: Can I start with "Lorem ipsum dolor sit amet"? A: Yes, tick the option to begin with the classic opening sentence.
ui:
- select #mode: paragraphs | sentences | words
- number input #count (1-100, default 3)
- checkbox #classic (start with "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", default checked)
- button #generate, button #copy, textarea/pre #output (readonly), small #status (counts words/chars)
logic:
- Word bank of ~60 lorem words; pick randomly (Math.random).
- Sentence = 6-14 words, first letter capitalised, ends with a period; occasionally a comma inside.
- Paragraph = 3-7 sentences; paragraphs joined by blank line.
- words mode: exactly count words joined by spaces, lowercase, no trailing period.
- If #classic checked, the output's first sentence (or first words) is the classic opening.
- Clamp count to 1-100, treat invalid as 3. Generate on load and on any control change. Copy via navigator.clipboard with fallback.
content_outline:
- What is lorem ipsum?
- Why designers and developers use placeholder text
- How to use this generator
- Tips: when not to use lorem ipsum
reference: tools/uuid-generator.html
