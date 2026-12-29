slug: random-number-generator
name: Random Number Generator
category: Generators
title: Random Number Generator Online - Free & Private
description: Generate random numbers in any range, with or without repeats, plus dice rolls and coin flips. Free, private, runs in your browser.
faq:
- Q: Is this random number generator truly random? A: It uses the browser's crypto.getRandomValues, a cryptographically secure source, with rejection sampling to avoid bias.
- Q: How do I generate numbers without duplicates? A: Tick "Unique numbers only"; the count must not exceed the size of the range.
- Q: Can I pick a random number between 1 and 100? A: Yes, set Min to 1, Max to 100 and click Generate.
ui:
- #rng-min, #rng-max (number inputs, default 1 and 100)
- #rng-count (number, default 1, max 1000)
- #rng-unique (checkbox), #rng-sort (checkbox)
- #rng-decimals (number 0-6, default 0)
- #rng-generate button; #rng-output (result text, comma separated); #rng-copy button
- Quick buttons: #rng-dice (roll d6), #rng-coin (heads/tails) showing in #rng-quick
- #rng-error for validation messages
logic:
- Use crypto.getRandomValues with Uint32 and rejection sampling for unbiased integers.
- Validate min<=max, count 1-1000, integers/decimals valid; show error otherwise.
- Unique with decimals=0 requires count <= max-min+1; else error. Use Fisher-Yates or a Set loop.
- Decimals>0: min + random fraction*(max-min), toFixed(decimals); unique via Set.
- Sort ascending if checked. Copy uses navigator.clipboard with fallback.
content_outline:
- How random numbers are generated
- Using range, count and unique options
- Dice rolls, coin flips and everyday uses
- Pseudo-random vs cryptographic randomness
reference: tools/uuid-generator.html
