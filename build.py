#!/usr/bin/env python3
"""Static site builder for the utils site. Standard library only.

Inputs:
  config.json          site-wide settings (name, tagline, AdSense ids)
  tools.json           registry of every util (SEO metadata lives here)
  tools/<slug>.html    body fragment for each util (UI + explanation + <script>)
  pages/<name>.html    body fragment for static pages (about, privacy)
  assets/              copied as-is

Output: _site/ (ready for GitHub Pages)

Environment:
  SITE_URL   absolute base URL, e.g. https://user.github.io/free-utils/
             (the deploy workflow sets it from the Pages configuration)

The build FAILS on SEO/quality problems so a bad util never gets deployed.
"""
import html
import json
import os
import re
import shutil
import sys
from datetime import date

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, os.environ.get("OUT_DIR", "_site"))  # GitLab Pages needs "public"


def cslug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

errors = []


def fail(msg):
    errors.append(msg)


def esc(s):
    return html.escape(str(s), quote=True)


def load_json(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        return json.load(f)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(rel, content):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)


config = load_json("config.json")
tools = load_json("tools.json")
SITE = os.environ.get("SITE_URL", "http://localhost:8000/").strip()
if not SITE.endswith("/"):
    SITE += "/"
NAME = config["site_name"]
ADS_CLIENT = (config.get("adsense_client") or "").strip()
AD_SLOTS = config.get("adsense_slots") or {}
TODAY = date.today().isoformat()


def url(path=""):
    return SITE + path.lstrip("/")


# ---------------------------------------------------------------- validation
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
seen = set()
for t in tools:
    slug = t.get("slug", "")
    where = f"tools.json[{slug or '?'}]"
    for key in ("slug", "name", "description", "category", "added"):
        if not t.get(key):
            fail(f"{where}: missing '{key}'")
    if not SLUG_RE.match(slug):
        fail(f"{where}: slug must be lowercase-kebab-case")
    if slug in seen:
        fail(f"{where}: duplicate slug")
    seen.add(slug)
    title = t.get("title") or t.get("name", "")
    if len(title) > 60:
        fail(f"{where}: title is {len(title)} chars (max 60) - set a shorter 'title'")
    d = t.get("description", "")
    if not (70 <= len(d) <= 160):
        fail(f"{where}: description is {len(d)} chars (must be 70-160)")
    if t.get("category") not in config["categories"]:
        fail(f"{where}: category must be one of {config['categories']}")
    faq = t.get("faq") or []
    if len(faq) < 2:
        fail(f"{where}: add at least 2 'faq' entries ({{q, a}})")
    frag_path = os.path.join(ROOT, "tools", f"{slug}.html")
    if not os.path.exists(frag_path):
        fail(f"{where}: missing fragment tools/{slug}.html")
        continue
    frag = read(frag_path)
    t["_fragment"] = frag
    if re.search(r"<h1[\s>]", frag, re.I):
        fail(f"tools/{slug}.html: must not contain <h1> (the build adds it)")
    if re.search(r"<(html|head|body)[\s>]", frag, re.I):
        fail(f"tools/{slug}.html: must be a body fragment, not a full document")
    if re.search(r"<script[^>]+src=[\"']https?://", frag, re.I):
        fail(f"tools/{slug}.html: external scripts are not allowed (keep tools self-contained)")
    words = len(re.findall(r"\w+", re.sub(r"<script.*?</script>|<[^>]+>", " ", frag, flags=re.S)))
    if words < 250:
        fail(f"tools/{slug}.html: only {words} words of text - add a how-to/explanation section (min 250)")
    if "<h2" not in frag:
        fail(f"tools/{slug}.html: needs at least one <h2> content section")

for f in sorted(os.listdir(os.path.join(ROOT, "tools"))):
    if f.endswith(".html") and f[:-5] not in seen:
        fail(f"tools/{f}: has no entry in tools.json")

if errors:
    print("BUILD FAILED:\n  - " + "\n  - ".join(errors), file=sys.stderr)
    sys.exit(1)


# ---------------------------------------------------------------- layout
def ads_head():
    if not ADS_CLIENT:
        return ""
    return (
        f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={esc(ADS_CLIENT)}" '
        'crossorigin="anonymous"></script>'
    )


def ad_slot(position):
    slot_id = (AD_SLOTS.get(position) or "").strip()
    if not (ADS_CLIENT and slot_id):
        return ""  # with only a client id, Google Auto ads places ads itself
    return (
        f'<div class="ad-slot" data-pos="{position}"><ins class="adsbygoogle" style="display:block" '
        f'data-ad-client="{esc(ADS_CLIENT)}" data-ad-slot="{esc(slot_id)}" data-ad-format="auto" '
        'data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>'
    )


def page(*, path, title, description, body, jsonld=(), og_type="website"):
    canonical = url(path)
    full_title = title if title == NAME else f"{title} | {NAME}"
    ld = "\n".join(
        f'<script type="application/ld+json">{json.dumps(obj, ensure_ascii=False)}</script>' for obj in jsonld
    )
    ads_on = ' class="ads-on"' if (ADS_CLIENT and any(AD_SLOTS.values())) else ""
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(full_title)}</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(canonical)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="{esc(NAME)}">
<meta property="og:title" content="{esc(full_title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{esc(canonical)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#2f6fde">
<link rel="icon" href="{url('assets/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="{url('assets/style.css')}">
{ads_head()}
{ld}
</head>
<body{ads_on}>
<header class="site-header"><div class="wrap">
  <a class="logo" href="{url()}">{esc(NAME)}</a>
  <nav><a href="{url()}#all-tools">All tools</a><a href="{url('about/')}">About</a></nav>
</div></header>
<main class="wrap">
{body}
</main>
<footer class="site-footer"><div class="wrap">
  <a href="{url()}">Home</a><a href="{url('about/')}">About</a><a href="{url('privacy/')}">Privacy</a>
  <p>&copy; {date.today().year} {esc(NAME)}. All tools run in your browser &mdash; your data never leaves your device.</p>
</div></footer>
</body>
</html>
"""


# ---------------------------------------------------------------- build
os.makedirs(OUT, exist_ok=True)
for child in os.listdir(OUT):  # clear contents, not the folder (a dev server may hold it open)
    p = os.path.join(OUT, child)
    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(OUT, "assets"))

by_cat = {}
for t in tools:
    by_cat.setdefault(t["category"], []).append(t)


def card(t):
    return (
        f'<a class="card" href="{url("tools/" + t["slug"] + "/")}">'
        f'<strong>{esc(t["name"])}</strong><span>{esc(t["description"])}</span></a>'
    )


sitemap = [(url(), TODAY)]

# Tool pages
for t in tools:
    slug = t["slug"]
    path = f"tools/{slug}/"
    related = [x for x in by_cat[t["category"]] if x is not t]
    related += [x for x in sorted(tools, key=lambda x: x["added"], reverse=True) if x is not t and x not in related]
    related = related[:6]
    faq_html = "".join(f"<dt>{esc(q['q'])}</dt><dd>{esc(q['a'])}</dd>" for q in t["faq"])
    body = f"""
<nav class="crumbs" aria-label="Breadcrumb"><a href="{url()}">Home</a> &rsaquo; <a href="{url()}#cat-{cslug(t['category'])}">{esc(t['category'])}</a> &rsaquo; {esc(t['name'])}</nav>
<h1>{esc(t['name'])}</h1>
<p class="lede">{esc(t['description'])}</p>
{ad_slot('top')}
<article>
{t['_fragment']}
<section class="content">
<h2>Frequently asked questions</h2>
<dl class="faq">{faq_html}</dl>
</section>
</article>
{ad_slot('bottom')}
<section>
<h2>Related tools</h2>
<div class="grid related">{''.join(card(r) for r in related)}</div>
</section>
"""
    jsonld = [
        {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            "name": t["name"],
            "description": t["description"],
            "url": url(path),
            "applicationCategory": "UtilitiesApplication",
            "operatingSystem": "Any (web browser)",
            "isAccessibleForFree": True,
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": url()},
                {"@type": "ListItem", "position": 2, "name": t["category"], "item": url() + "#cat-" + cslug(t["category"])},
                {"@type": "ListItem", "position": 3, "name": t["name"], "item": url(path)},
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {"@type": "Question", "name": q["q"], "acceptedAnswer": {"@type": "Answer", "text": q["a"]}}
                for q in t["faq"]
            ],
        },
    ]
    write(
        path + "index.html",
        page(path=path, title=t.get("title") or t["name"], description=t["description"], body=body, jsonld=jsonld),
    )
    sitemap.append((url(path), t.get("updated") or t["added"]))

# Home page
sections = []
for cat in config["categories"]:
    items = sorted(by_cat.get(cat, []), key=lambda x: x["name"])
    if items:
        sections.append(
            f'<h2 class="cat-title" id="cat-{cslug(cat)}">{esc(cat)}</h2><div class="grid">{"".join(card(t) for t in items)}</div>'
        )
newest = sorted(tools, key=lambda x: x["added"], reverse=True)[:6]
home_body = f"""
<section class="hero">
<h1>Free online tools that just work</h1>
<p class="lede">{esc(config['tagline'])} {len(tools)} tools and counting &mdash; new ones are added regularly.</p>
<input class="search" type="text" id="q" placeholder="Search {len(tools)} tools..." aria-label="Search tools">
</section>
{ad_slot('top')}
<h2 class="cat-title">Newest tools</h2>
<div class="grid">{''.join(card(t) for t in newest)}</div>
<div id="all-tools">{''.join(sections)}</div>
<script>
document.getElementById('q').addEventListener('input', function (e) {{
  var q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('#all-tools .card').forEach(function (c) {{
    c.style.display = !q || c.textContent.toLowerCase().indexOf(q) > -1 ? '' : 'none';
  }});
  document.querySelectorAll('#all-tools .grid').forEach(function (g) {{
    var any = Array.prototype.some.call(g.children, function (c) {{ return c.style.display !== 'none'; }});
    g.style.display = any ? '' : 'none';
    g.previousElementSibling.style.display = any ? '' : 'none';
  }});
}});
</script>
"""
home_ld = [
    {"@context": "https://schema.org", "@type": "WebSite", "name": NAME, "url": url()},
    {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "url": url("tools/" + t["slug"] + "/"), "name": t["name"]}
            for i, t in enumerate(tools)
        ],
    },
]
write("index.html", page(path="", title=NAME, description=config["tagline"], body=home_body, jsonld=home_ld))

# Static pages
STATIC = {
    "about": ("About", f"About {NAME}: free browser-based tools that keep your data on your device."),
    "privacy": ("Privacy Policy", f"Privacy policy for {NAME}, including how advertising cookies are used."),
}
for name, (title, desc) in STATIC.items():
    body = "<section class='content'>" + read(os.path.join(ROOT, "pages", f"{name}.html")).replace("{{SITE_NAME}}", esc(NAME)) + "</section>"
    write(f"{name}/index.html", page(path=f"{name}/", title=title, description=desc, body=body))
    sitemap.append((url(f"{name}/"), TODAY))

# 404
write("404.html", page(path="404.html", title="Page not found", description="This page does not exist.",
                       body=f"<h1>Page not found</h1><p class='lede'>Try the <a href='{url()}'>full list of tools</a>.</p>"))

# sitemap.xml, robots.txt, ads.txt
xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for loc, mod in sitemap:
    xml.append(f"  <url><loc>{esc(loc)}</loc><lastmod>{mod}</lastmod></url>")
xml.append("</urlset>")
write("sitemap.xml", "\n".join(xml) + "\n")
write("robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {url('sitemap.xml')}\n")
if ADS_CLIENT:
    pub = ADS_CLIENT.replace("ca-", "")
    write("ads.txt", f"google.com, {pub}, DIRECT, f08c47fec0942fa0\n")
write(".nojekyll", "")

print(f"Built {len(tools)} tools -> {OUT} (SITE_URL={SITE})")
