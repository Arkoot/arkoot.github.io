#!/usr/bin/env python3
"""Turn a built site into forwarding pages for the old address (arkoot.github.io).

Usage: python scripts/make_redirects.py <built-dir> <new-base-url>
Every *.html becomes a small page that forwards at once to the same path on the new address, keeping any
?query and #hash. 404.html forwards unknown paths too. Everything else is removed except robots.txt, which
must keep allowing crawlers so search engines can see the move. Standard library only.
"""
import html
import json
import os
import sys

out, base = sys.argv[1], sys.argv[2].rstrip("/") + "/"

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This page has moved</title>
<link rel="canonical" href="{href}">
<script>location.replace({js});</script>
{refresh}
</head>
<body><p>This page has moved to <a href="{href}">{href}</a>.</p></body>
</html>
"""

count = 0
for folder, _, files in os.walk(out, topdown=False):
    for name in files:
        full = os.path.join(folder, name)
        rel = os.path.relpath(full, out).replace(os.sep, "/")
        if name.endswith(".html"):
            if rel == "404.html":  # unknown path: keep the path the visitor asked for
                target, js = base, json.dumps(base) + "+location.pathname.slice(1)+location.search+location.hash"
                refresh = ""
            else:
                target = base + (rel[: -len("index.html")] if name == "index.html" else rel)
                js = json.dumps(target) + "+location.search+location.hash"
                refresh = f'<meta http-equiv="refresh" content="0; url={html.escape(target)}">'
            with open(full, "w", encoding="utf-8", newline="\n") as f:
                f.write(PAGE.format(href=html.escape(target), js=js, refresh=refresh))
            count += 1
        elif rel == "robots.txt":
            with open(full, "w", encoding="utf-8", newline="\n") as f:
                f.write(f"User-agent: *\nAllow: /\n\nSitemap: {base}sitemap.xml\n")
        else:
            os.remove(full)
    if folder != out and not os.listdir(folder):
        os.rmdir(folder)
print(f"Wrote {count} forwarding pages -> {base}")
