slug: number-base-converter
name: Number Base Converter
category: Converters
title: Binary, Decimal & Hex Converter - Number Base Tool
description: Convert numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36. Handles very large numbers. Free and private in your browser.
faq:
- q: How do I convert binary to decimal?
  a: Multiply each binary digit by a power of two based on its position, counting from zero on the right, and add the results. For example 1011 is 8 + 0 + 2 + 1 = 11.
- q: What are the digits in hexadecimal?
  a: Hexadecimal uses the digits 0 to 9 and the letters A to F, where A is 10 and F is 15. One hex digit represents exactly four binary digits.
- q: Can it convert very large numbers?
  a: Yes. It uses arbitrary-precision integers (BigInt), so numbers far beyond the normal 64-bit limit convert without losing digits.
ui:
- input#value (text), select#from with options 2,8,10,16 and a "custom" via number input#from-custom (2-36)  (simplest: input[type=number]#from min 2 max 36 value 10 plus quick buttons for 2, 8, 10, 16)
- Results list: four read-only inputs for binary(2), octal(8), decimal(10), hex(16), plus one for a custom target base (number input#to-custom, default 36) and its read-only output; each with a copy button
- div#status.status
logic:
- Parse the value as a BigInt in the source base manually (digit by digit, case-insensitive, allow optional leading "-" and ignore spaces/underscores and 0x/0b/0o prefixes). Invalid digit for the base: error naming the offending character.
- Convert with BigInt.toString(base). Uppercase hex and bases above 10.
- Live update on input. Empty: hint.
content_outline:
- How to convert between number bases
- What number bases are (positional notation)
- Binary, octal and hexadecimal in computing
- Worked examples
reference: tools/unix-timestamp-converter.html
