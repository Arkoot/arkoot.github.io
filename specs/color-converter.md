slug: color-converter
name: Color Converter (HEX, RGB, HSL)
category: Developer
title: HEX to RGB Color Converter (HEX, RGB, HSL)
description: Convert colors between HEX, RGB and HSL with a live preview and color picker. Copy CSS values in one click. Free, fast and private in your browser.
faq:
- q: How do I convert HEX to RGB?
  a: Split the six-digit HEX code into three pairs and convert each from base 16 to decimal. For example #FF8800 becomes rgb(255, 136, 0).
- q: What is the difference between RGB and HSL?
  a: RGB mixes red, green and blue light, while HSL describes a color by hue (the angle on the color wheel), saturation (intensity) and lightness, which is easier to adjust by hand.
- q: Does it support 3-digit HEX and transparency?
  a: Yes. Short codes such as #f80 are expanded to #ff8800, and 8-digit HEX codes or rgba values include an alpha (opacity) channel.
ui:
- input[type=color]#picker, div#swatch (a 80px tall box showing the color, with a checkerboard-free simple border)
- text inputs: #hex, #rgb, #hsl (each with a copy button next to it, ids copy-hex, copy-rgb, copy-hsl)
- div#status.status
logic:
- Typing in any of the three fields parses it (hex: 3,4,6,8 digits with or without #; rgb()/rgba() with 0-255 ints or %; hsl()/hsla()) and updates the other two, the picker and the swatch. Invalid input: status err and leave other fields.
- Picker change updates all. Output formats: #rrggbb (or #rrggbbaa if alpha<1), rgb(r, g, b) / rgba(r, g, b, a), hsl(h, s%, l%) / hsla(...), rounded integers for hsl.
- Standard conversion formulas; handle gray (s=0). Default color #2f6fde on load.
content_outline:
- How to convert colors
- HEX, RGB and HSL explained
- Choosing colors for the web (contrast and accessibility basics, WCAG 4.5:1)
- Quick reference: the web safe basic colors and their codes
reference: tools/unix-timestamp-converter.html
