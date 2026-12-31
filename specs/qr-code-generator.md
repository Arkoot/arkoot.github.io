slug: qr-code-generator
name: QR Code Generator
category: Generators
title: Free QR Code Generator - No Sign-Up, PNG & SVG
description: Create QR codes for links, text, Wi-Fi, email and phone numbers. Download as PNG or SVG. Free, no sign-up, and made in your browser.
why: offered by 12 of 24 live tool sites checked on 2026-12-31 (joint most common); missing here.
faq:
- Do these QR codes expire? No. The content is stored in the pattern itself, so it has no expiry date; a link only stops working if the page it points to goes away.
- Can I use them commercially? Yes, there is no charge or watermark; QR Code is a registered trademark of DENSO WAVE.
- Is what I enter uploaded? No, the code is drawn in the browser.
ui:
- #type select (text, wifi, email, phone) shows one matching field group
- #text; #ssid #wpass #wsec #whidden; #mail #subject #mbody; #tel
- #ecc (L, M, Q, H; default M), #size (256, 512, 1024, 2048), #fg and #bg colors
- #qr canvas preview, #status, #png #svg #copy buttons
logic:
- Own encoder, byte mode, UTF-8, versions 1-40, Reed-Solomon over GF(256) poly 0x11D, all 8 masks scored by the 4 penalty rules, 4-module quiet zone.
- Wi-Fi: WIFI:T:..;S:..;P:..;H:true;; with backslash escaping of \ ; , : and double quote. Email: mailto with encoded subject and body. Phone: tel with spaces and punctuation removed.
- Too long: say how many bytes fit at this error correction level. Empty: hint, buttons disabled.
- Warn when contrast is under 3:1 or the code is lighter than its background.
content_outline: How to make a QR code / How a QR code stores data / Choosing an error correction level / Printing and testing tips
test: decode the canvas with an independent reader for every version and level, plus Unicode, Wi-Fi and email.
reference: tools/color-converter.html
