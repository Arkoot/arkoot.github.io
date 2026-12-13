slug: html-encode-decode
name: HTML Entity Encode & Decode
category: Developer
title: HTML Entity Encoder & Decoder Online
description: Encode special characters to HTML entities or decode entities back to text. Handles named and numeric entities. Free and private in your browser.
faq:
- q: Why do I need to encode HTML entities?
  a: Characters such as <, > and & have special meaning in HTML. Encoding them as &lt;, &gt; and &amp; makes the browser show them as text instead of treating them as markup, which also helps prevent cross-site scripting.
- q: What is the difference between named and numeric entities?
  a: Named entities use a readable name such as &copy;, while numeric entities use the character's Unicode code point such as &#169; or &#xA9;. Both display the same character.
- q: Does decoding run any scripts in my text?
  a: No. Decoding uses a safe text parser and never inserts your text into the page as HTML, so scripts in the input are not executed.
ui:
- textarea#in, textarea#out (readonly)
- button#enc.primary "Encode", button#dec "Decode", button#copy, button#swap ("Use output as input")
- checkbox#all: "Encode all non-ASCII characters as numeric entities"
- div#status.status
logic:
- Encode: always replace & < > " ' (as &#39;). If #all checked, also replace every char with code > 126 using &#N; (handle surrogate pairs via codePointAt/for..of).
- Decode: support the common named entities (amp, lt, gt, quot, apos, nbsp, copy, reg, trade, euro, pound, yen, cent, hellip, mdash, ndash, lsquo, rsquo, ldquo, rdquo, bull, middot, times, divide, deg, plusmn, laquo, raquo) plus &#N; and &#xH;. Unknown entities stay unchanged. Use a single regex replace; do NOT use innerHTML.
- Empty input: hint.
content_outline:
- How to encode and decode HTML entities
- The five characters you must always escape
- Named vs numeric entities
- HTML encoding and security (XSS)
reference: tools/url-encode-decode.html
