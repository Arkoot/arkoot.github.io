slug: roman-numeral-converter
name: Roman Numeral Converter
category: Converters
title: Roman Numeral Converter Online - Numbers to Roman
description: Convert numbers to Roman numerals and Roman numerals back to numbers instantly. Free, private, runs in your browser with nothing uploaded.
faq:
- Q: What is the largest number in standard Roman numerals? A: Standard notation covers 1 to 3999 because there is no standard symbol above M repeated three times.
- Q: How do I write 4 or 9 in Roman numerals? A: Use subtractive notation: IV is 4 and IX is 9, with a smaller symbol before a larger one.
- Q: Is there a Roman numeral for zero? A: No, the Romans had no zero symbol, so conversion starts at 1 (I).
ui:
- #num (number input, 1-3999): the decimal number
- #roman (text input): the Roman numeral
- Typing in #num fills #roman; typing in #roman fills #num (two-way)
- #error (text): shows validation messages
- #copy button: copies the Roman numeral
logic:
- Number to Roman: greedy over [1000 M, 900 CM, 500 D, 400 CD, 100 C, 90 XC, 50 L, 40 XL, 10 X, 9 IX, 5 V, 4 IV, 1 I].
- Roman to number: trim, uppercase; accept only if it matches ^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$ and is non-empty; otherwise show error "Invalid Roman numeral".
- Number must be an integer 1-3999 else show error "Enter a whole number from 1 to 3999". Empty input clears both fields and error.
content_outline:
- How Roman numerals work
- Subtractive notation rules
- Converting numbers step by step
- Where Roman numerals are still used
reference: tools/unix-timestamp-converter.html
