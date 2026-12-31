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
CAT_PAGES = load_json("pages/categories.json")
SITE = os.environ.get("SITE_URL", "http://localhost:8000/").strip()
if not SITE.endswith("/"):
    SITE += "/"
NAME = config["site_name"]
ADS_CLIENT = (os.environ.get("ADSENSE_CLIENT") or config.get("adsense_client") or "").strip()
AD_SLOTS = dict(config.get("adsense_slots") or {})
for _pos in ("side", "bottom"):  # env overrides let us preview the ad layout without touching config.json
    if os.environ.get("ADSENSE_SLOT_" + _pos.upper()):
        AD_SLOTS[_pos] = os.environ["ADSENSE_SLOT_" + _pos.upper()]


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

for s in config.get("popular", []):
    if s not in seen:
        fail(f"config.json popular: unknown slug '{s}'")

if errors:
    print("BUILD FAILED:\n  - " + "\n  - ".join(errors), file=sys.stderr)
    sys.exit(1)

# Order: curated popularity list first (most searched tools), then everything else newest first, then by name.
RANK = {s: i for i, s in enumerate(config.get("popular", []))}
tools.sort(key=lambda t: t["name"])
tools.sort(key=lambda t: t["added"], reverse=True)
tools.sort(key=lambda t: RANK.get(t["slug"], 10 ** 6))
ICONS = config.get("category_icons", {})


# ---------------------------------------------------------------- layout
def ads_head():
    if not ADS_CLIENT:
        return ""
    return (
        f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={esc(ADS_CLIENT)}" '
        'crossorigin="anonymous"></script>'
    )


HAS_RAIL = bool(ADS_CLIENT and (AD_SLOTS.get("side") or "").strip())
ADS_ON = bool(ADS_CLIENT and any((v or "").strip() for v in AD_SLOTS.values()))


def analytics_head():
    """Google Analytics 4, off until config.json has a ga_measurement_id (G-XXXXXXX).
    No analytics cookies in the EEA, UK and Switzerland, and no ad features anywhere."""
    gid = (config.get("ga_measurement_id") or "").strip()
    if not re.fullmatch(r"G-[A-Z0-9]{4,}", gid):
        return ""
    region = json.dumps("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split())
    off = "ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'"
    return (
        f'<script async src="https://www.googletagmanager.com/gtag/js?id={gid}"></script>'
        "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}"
        f"gtag('consent','default',{{{off},analytics_storage:'granted'}});"
        f"gtag('consent','default',{{{off},analytics_storage:'denied',region:{region}}});"
        f"gtag('js',new Date());gtag('config','{gid}',{{allow_google_signals:false,allow_ad_personalization_signals:false,"
        "page_location:location.origin+location.pathname,page_path:location.pathname});</script>"
    )


def ad_slot(position):
    """At most two ads per page, tool pages only: 'side' (desktop rail) and 'bottom' (below the FAQ).
    Ads are off until config.json has adsense_client and slot ids."""
    assert position in ("side", "bottom"), position
    slot_id = (AD_SLOTS.get(position) or "").strip()
    if not (ADS_CLIENT and slot_id):
        return ""
    push = "(adsbygoogle=window.adsbygoogle||[]).push({});"
    if position == "side":  # only load the rail ad when the rail is actually visible
        push = "if(matchMedia('(min-width:1160px)').matches){" + push + "}"
    if position == "side":  # one fixed medium rectangle (300x250): small and unobtrusive
        ins = (
            f'<ins class="adsbygoogle" style="display:inline-block;width:300px;height:250px" '
            f'data-ad-client="{esc(ADS_CLIENT)}" data-ad-slot="{esc(slot_id)}"></ins>'
        )
    else:  # a short, wide banner under the FAQ (never taller than ~120px)
        ins = (
            f'<ins class="adsbygoogle" style="display:block" data-ad-client="{esc(ADS_CLIENT)}" '
            f'data-ad-slot="{esc(slot_id)}" data-ad-format="horizontal" data-full-width-responsive="false"></ins>'
        )
    return f'<div class="ad-slot ad-{position}">{ins}<script>{push}</script></div>'


def verification_tag():
    """Google Search Console ownership tag, home page only. Must stay in place to remain verified."""
    code = (config.get("google_site_verification") or "").strip()
    return f'<meta name="google-site-verification" content="{esc(code)}">' if code else ""


def page(*, path, title, description, body, jsonld=(), og_type="website", kind="page", slug=""):
    canonical = url(path)
    # Google cuts titles at roughly 60-65 characters, so leave the brand off when it would not fit.
    full_title = title if NAME in title or len(title) + len(NAME) + 3 > 62 else f"{title} | {NAME}"
    ld = "\n".join(
        f'<script type="application/ld+json">{json.dumps(obj, ensure_ascii=False)}</script>' for obj in jsonld
    )
    classes = ["pg-" + kind]
    if kind == "tool" and ADS_ON:
        classes.append("ads-on")
        if HAS_RAIL:
            classes.append("has-rail")
    slug_attr = f' data-slug="{esc(slug)}"' if slug else ""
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
<meta property="og:image" content="{url('assets/og.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{esc(NAME)}: free online tools that just work">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2f6fde">
<link rel="icon" href="{url('assets/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="{url('assets/style.css')}">
<script>try{{var t=localStorage.getItem('utl.theme');if(t)document.documentElement.setAttribute('data-theme',t)}}catch(e){{}}</script>
{ads_head() if kind == "tool" and ADS_ON else ""}
{verification_tag() if not path else ""}
{analytics_head()}
{ld}
</head>
<body class="{' '.join(classes)}"{slug_attr}>
<header class="site-header"><div class="wrap">
  <a class="logo" href="{url()}"><span class="logo-mark" aria-hidden="true">&#9889;</span><span>{esc(NAME)}</span></a>
  <form class="hsearch" role="search" action="{url()}" method="get"><input type="search" name="q" placeholder="Search tools" aria-label="Search tools" autocomplete="off"></form>
  <nav><a href="{url('connect/')}">AI connect</a><a href="{url(cat_path('Tax'))}">Tax</a><a href="{url('guides/')}">Visas</a><a href="{url()}#all-tools">All tools</a><a href="{url('about/')}">About</a><button type="button" id="theme" class="icon-btn" aria-label="Switch light or dark theme" title="Switch light or dark theme">&#9680;</button></nav>
</div></header>
<main class="wrap">
{body}
</main>
<footer class="site-footer"><div class="wrap">
  <nav class="foot-cats" aria-label="Tool categories">{category_links()}</nav>
  <a href="{url()}">Home</a><a href="{url('guides/')}">Visa guides</a><a href="{url('connect/')}">Connect to AI (MCP)</a><a href="{url('about/')}">About</a><a href="{url('privacy/')}">Privacy</a>
  <p>&copy; {date.today().year} {esc(NAME)}. On this website, tools run in your browser and what you enter stays on your device.</p>
</div></footer>
<script src="{url('assets/app.js')}" defer></script>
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


def cat_path(cat):
    return f"category/{cslug(cat)}/"


def category_links():
    return "".join(f'<a href="{url(cat_path(c))}">{esc(c)}</a>' for c in config["categories"] if by_cat.get(c))


STOP = set("a an and any as at by for free from in into is it of on online or the to tool tools with your you no "
           "browser runs calculator generator converter sign up instantly private see get".split())


def keywords(t):
    return set(re.findall(r"[a-z0-9]{2,}", (t["name"] + " " + t["description"]).lower())) - STOP


def related_tools(t):
    """Six links: the next four in the same category (a ring, so every tool is linked from its neighbours),
    then the tools elsewhere on the site that share the most keywords."""
    same = by_cat[t["category"]]
    i = same.index(t)
    ring = (same[i + 1:] + same[:i])[:4]
    mine = keywords(t)
    others = [x for x in tools if x is not t and x not in ring]
    others.sort(key=lambda x: -len(mine & keywords(x)))  # stable: ties stay in popularity order
    return (ring + others)[:6]


def card(t):
    icon = ICONS.get(t["category"], "\U0001F6E0")
    return (
        f'<div class="card-wrap" data-slug="{esc(t["slug"])}">'
        f'<a class="card" href="{url("tools/" + t["slug"] + "/")}">'
        f'<span class="ico" aria-hidden="true">{icon}</span>'
        f'<span class="card-body"><strong>{esc(t["name"])}</strong><span class="desc">{esc(t["description"])}</span></span></a>'
        f'<button type="button" class="fav" data-slug="{esc(t["slug"])}" aria-pressed="false" '
        f'aria-label="Save {esc(t["name"])} to favorites" title="Save to favorites">&#9734;</button></div>'
    )


def changed(t):
    return t.get("updated") or t["added"]


sitemap = [(url(), max(changed(t) for t in tools))]

# Tool pages
for t in tools:
    slug = t["slug"]
    path = f"tools/{slug}/"
    related = related_tools(t)
    faq_html = "".join(f"<dt>{esc(q['q'])}</dt><dd>{esc(q['a'])}</dd>" for q in t["faq"])
    rail = f'<aside class="rail" aria-label="Advertisement">{ad_slot("side")}</aside>' if HAS_RAIL else ""
    body = f"""
<nav class="crumbs" aria-label="Breadcrumb"><a href="{url()}">Home</a> &rsaquo; <a href="{url(cat_path(t['category']))}">{esc(t['category'])}</a> &rsaquo; {esc(t['name'])}</nav>
<div class="tool-layout{' has-rail' if HAS_RAIL else ''}">
<div class="tool-main">
<div class="title-row"><h1>{esc(t['name'])}</h1></div>
<p class="lede">{esc(t['description'])}</p>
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
<p><a href="{url(cat_path(t['category']))}">See all {esc(t['category'])} tools</a></p>
</section>
</div>
{rail}
</div>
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
                {"@type": "ListItem", "position": 2, "name": t["category"], "item": url(cat_path(t["category"]))},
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
        page(path=path, title=t.get("title") or t["name"], description=t["description"], body=body, jsonld=jsonld,
             kind="tool", slug=slug),
    )
    sitemap.append((url(path), t.get("updated") or t["added"]))

# Category pages (text in pages/categories.json; a new category without an entry gets a plain page)
for cat in config["categories"]:
    items = by_cat.get(cat, [])
    if not items:
        continue
    info = CAT_PAGES.get(cat, {})
    path = cat_path(cat)
    title = info.get("title") or f"Free Online {cat} Tools"
    desc = info.get("description") or f"Free online {cat} tools that run in your browser. No sign-up and nothing to install."
    intro = "".join(f"<p>{esc(x)}</p>" for x in info.get("intro", []))
    tips = "".join(f"<li>{esc(x)}</li>" for x in info.get("tips", []))
    body = f"""
<nav class="crumbs" aria-label="Breadcrumb"><a href="{url()}">Home</a> &rsaquo; {esc(cat)}</nav>
<h1>{esc(title)}</h1>
<p class="lede">{esc(desc)}</p>
<div class="grid">{''.join(card(x) for x in items)}</div>
<section class="content">
<h2>About these tools</h2>
{intro}
{f'<h2>Which one should you use?</h2><ul>{tips}</ul>' if tips else ''}
</section>
"""
    ld = [
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "description": desc, "url": url(path),
         "mainEntity": {"@type": "ItemList", "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "url": url("tools/" + x["slug"] + "/"), "name": x["name"]}
             for i, x in enumerate(items)]}},
        {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": url()},
            {"@type": "ListItem", "position": 2, "name": cat, "item": url(path)}]},
    ]
    write(path + "index.html", page(path=path, title=title, description=desc, body=body, jsonld=ld, kind="category"))
    sitemap.append((url(path), max(changed(x) for x in items)))

# Guides (guides.json: step-by-step visa help; checked by scripts/check_guides.py)
GUIDES = load_json("guides.json")["guides"]
MONTHS = "January February March April May June July August September October November December".split()


def nice_date(iso):
    y, m, d = iso.split("-")
    return f"{int(d)} {MONTHS[int(m) - 1]} {y}"


def guide_card(g):
    return (f'<div class="card-wrap"><a class="card" href="{url("guides/" + g["slug"] + "/")}"><span class="ico" aria-hidden="true">\U0001F6C2</span>'
            f'<span class="card-body"><strong>{esc(g["name"])}</strong><span class="desc">{esc(g["description"])}</span></span></a></div>')


def ul(items):
    return "<ul>" + "".join(f"<li>{esc(x)}</li>" for x in items) + "</ul>"


GUIDE_NOTE = (f"{NAME} is not a government website and does not give legal advice. Rules and fees change, and they can differ by country. "
              "Always confirm on the official pages before you pay or travel.")
for g in GUIDES:
    path = f"guides/{g['slug']}/"
    others = [x for x in GUIDES if x is not g]
    others.sort(key=lambda x: x["country"] != g["country"])
    form = ""
    if g.get("form"):
        form = "<h2 id='form'>What each section asks</h2><dl class='faq'>" + "".join(f"<dt>{esc(a)}</dt><dd>{esc(b)}</dd>" for a, b in g["form"]) + "</dl>"
    body = f"""
<nav class="crumbs" aria-label="Breadcrumb"><a href="{url()}">Home</a> &rsaquo; <a href="{url('guides/')}">Visa guides</a> &rsaquo; {esc(g['name'])}</nav>
<h1>{esc(g['name'])}</h1>
<p class="lede">{esc(g['description'])}</p>
<p class="guide-checked">Last checked: <time datetime="{g['checked']}">{nice_date(g['checked'])}</time></p>
<section class="content guide">
{''.join(f'<p>{esc(x)}</p>' for x in g['intro'])}
<dl class="guide-facts">{''.join(f'<div><dt>{esc(a)}</dt><dd>{esc(b)}</dd></div>' for a, b in g['facts'])}</dl>
<h2 id="steps">Steps</h2>
<ol class="guide-steps">{''.join(f'<li><b>{esc(a)}</b><p>{esc(b)}</p></li>' for a, b in g['steps'])}</ol>
<h2 id="documents">Documents you need</h2>
{''.join(f'<h3>{esc(a)}</h3>{ul(b)}' for a, b in g['documents'])}
{form}
<h2 id="mistakes">Common mistakes</h2>
{ul(g['mistakes'])}
<h2 id="faq">Frequently asked questions</h2>
<dl class="faq">{''.join(f'<dt>{esc(a)}</dt><dd>{esc(b)}</dd>' for a, b in g['faq'])}</dl>
<h2 id="sources">Official pages</h2>
<ul>{''.join(f'<li><a href="{esc(b)}" rel="noopener">{esc(a)}</a></li>' for a, b in g['sources'])}</ul>
<h2>Ask other applicants</h2>
<p>{' '.join(f'<a href="{esc(b)}" rel="nofollow noopener">{esc(a)}</a>' for a, b in g['community'])} on Reddit is useful for recent waiting times and experiences. Posts there are personal opinions, not rules, so never share passport or application numbers.</p>
<p class="guide-note">{esc(GUIDE_NOTE)}</p>
</section>
<section>
<h2>Other visa guides</h2>
<div class="grid related">{''.join(guide_card(x) for x in others[:4])}</div>
<p><a href="{url('guides/')}">See all visa guides</a></p>
</section>
"""
    ld = [
        {"@context": "https://schema.org", "@type": "Article", "headline": g["title"], "description": g["description"], "url": url(path),
         "dateModified": g["checked"], "author": {"@type": "Organization", "name": NAME, "url": url()}},
        {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": url()},
            {"@type": "ListItem", "position": 2, "name": "Visa guides", "item": url("guides/")},
            {"@type": "ListItem", "position": 3, "name": g["name"], "item": url(path)}]},
        {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in g["faq"]]},
    ]
    write(path + "index.html", page(path=path, title=g["title"], description=g["description"], body=body, jsonld=ld, og_type="article"))
    sitemap.append((url(path), g["checked"]))
write("guides/index.html", page(
    path="guides/", title="Visa Guides - Steps, Forms and Documents by Country",
    description="Plain step-by-step visa guides: how to fill in the DS-160, documents, fees and mistakes to avoid for the US, UK, Europe, Canada and more.",
    body=f"""
<nav class="crumbs" aria-label="Breadcrumb"><a href="{url()}">Home</a> &rsaquo; Visa guides</nav>
<h1>Visa guides</h1>
<p class="lede">What to do, in what order, and which documents to have ready. Every guide links to the official pages and shows when it was last checked.</p>
<div class="grid">{''.join(guide_card(g) for g in GUIDES)}</div>
<section class="content"><p class="guide-note">{esc(GUIDE_NOTE)}</p></section>
"""))
sitemap.append((url("guides/"), max(g["checked"] for g in GUIDES)))

# Home page
# Counted by scripts/build_mcp.mjs; without it (local preview, forwarding pages) use a safe wording.
MCP_COUNT = os.environ.get("MCP_COUNT", "").strip() or "more than 180"
total_tools = len(tools)
chips = [f'<button type="button" class="chip on" data-cat="all" aria-pressed="true">All<small>{total_tools}</small></button>']
sections = []
for cat in config["categories"]:
    items = by_cat.get(cat, [])  # already in popularity order
    if items:
        ic = ICONS.get(cat, "")
        chips.append(
            f'<button type="button" class="chip" data-cat="{esc(cat)}" aria-pressed="false">{ic} {esc(cat)}<small>{len(items)}</small></button>'
        )
        sections.append(
            f'<section class="cat-sec" data-cat="{esc(cat)}"><h3 class="cat-title" id="cat-{cslug(cat)}">{ic} <a href="{url(cat_path(cat))}">{esc(cat)}</a></h3>'
            f'<div class="grid">{"".join(card(t) for t in items)}</div></section>'
        )
popular = tools[:12]
tools_data = json.dumps(
    [
        {"s": t["slug"], "n": t["name"], "d": t["description"], "c": t["category"],
         "i": ICONS.get(t["category"], "\U0001F6E0"), "u": url("tools/" + t["slug"] + "/")}
        for t in tools
    ],
    ensure_ascii=False,
).replace("</", "<\\/")
FOCUS_TAX = [("india-income-tax-calculator", "India income tax"), ("fast-ds-calculator", "FAST-DS 2026"), ("tds-calculator", "TDS"),
             ("us-income-tax-calculator", "US income tax"), ("us-take-home-pay-calculator", "US take-home pay"), ("us-capital-gains-tax-calculator", "US capital gains")]
focus_tax = "".join(f'<a href="{url("tools/" + s + "/")}">{esc(n)}</a>' for s, n in FOCUS_TAX if any(t["slug"] == s for t in tools))
home_body = f"""
<section class="hero">
<span class="eyebrow">Free &middot; No sign-up &middot; Runs in your browser</span>
<h1>Free online tools that just work</h1>
<p class="lede">{esc(config['tagline'])}</p>
<div class="searchbar"><input class="search" type="search" id="q" placeholder="Search {total_tools} tools: json, bmi, regex, password..." aria-label="Search tools" autocomplete="off"><kbd>/</kbd></div>
<div class="hero-actions"><button type="button" id="surprise" class="btn primary">&#127922; Surprise me</button><a class="btn" href="#all-tools">Browse all tools</a></div>
</section>
<section id="results" hidden>
<div class="section-title"><h2>Search results</h2><small id="results-note"></small></div>
<div class="grid" id="results-grid"></div>
</section>
<section id="focus" class="focus">
<article class="focus-card">
<h2><a href="{url('connect/')}">&#129302; Use {esc(NAME)} inside your AI assistant</a></h2>
<p>Connect Claude, Codex, Cursor or VS Code once, and your assistant can run {MCP_COUNT} of these tools for you while you chat. It is free, with no account and no API key.</p>
<div class="copy-box"><pre><code>{url('mcp')}</code></pre></div>
<p class="focus-act"><a class="btn primary" href="{url('connect/')}">See how to connect</a></p>
</article>
<article class="focus-card">
<h2><a href="{url(cat_path('Tax'))}">&#129534; Tax calculators for India and the US</a></h2>
<p>See what you owe, step by step, with current rates. Compare India's old and new regimes, check the FAST-DS 2026 cost, or work out your US take-home pay.</p>
<div class="focus-links">{focus_tax}</div>
<p class="focus-act"><a class="btn primary" href="{url(cat_path('Tax'))}">See all {len(by_cat.get('Tax', []))} tax calculators</a></p>
</article>
</section>
<div class="hero-stats">
<div><b data-count="{total_tools}">{total_tools}</b><span>free tools</span></div>
<div><b data-count="{len(chips) - 1}">{len(chips) - 1}</b><span>categories</span></div>
<div><b data-count="0">0</b><span>sign-ups or uploads</span></div>
<div><b data-count="100" data-suffix="%">100%</b><span>in your browser</span></div>
</div>
<section id="totd" class="totd" hidden>
<span class="ico totd-ico" aria-hidden="true"></span>
<div class="totd-text"><small>Tool of the day</small><strong class="totd-name"></strong><p class="totd-desc"></p></div>
<a class="btn primary totd-go" href="#">Try it &rarr;</a>
</section>
<section id="mine" hidden>
<div class="section-title"><h2>&#11088; Your tools</h2><small>Favorites and recently used, saved only on this device</small></div>
<div class="grid" id="mine-grid"></div>
</section>
<section id="popular">
<div class="section-title"><h2>&#128293; Popular tools</h2><small>The ones people look for most</small></div>
<div class="grid">{''.join(card(t) for t in popular)}</div>
</section>
<section id="visa-guides">
<div class="section-title"><h2>&#128706; Visa guides</h2><small><a href="{url('guides/')}">See all {len(GUIDES)}</a></small></div>
<div class="grid">{''.join(guide_card(g) for g in GUIDES[:3])}</div>
</section>
<section id="all-tools">
<div class="section-title"><h2>All tools</h2></div>
<div class="chips" role="group" aria-label="Filter by category">{''.join(chips)}</div>
{''.join(sections)}
</section>
<script type="application/json" id="tools-data">{tools_data}</script>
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
write("index.html", page(path="", title=config.get("home_title") or NAME,
                         description=config.get("home_description") or config["tagline"], body=home_body, jsonld=home_ld, kind="home"))

# Static pages
STATIC = {
    "about": (f"About {NAME}", f"About {NAME}: who it is for, how the free browser-based tools work, and how your data stays on your device."),
    "privacy": ("Privacy Policy", f"Privacy policy for {NAME}: what stays on your device, and how analytics and advertising cookies are used."),
    "connect": ("Free MCP Server With 180+ Tools for AI Assistants", f"Connect {NAME} to Claude, Codex, Cursor or VS Code with one free MCP server. Your assistant can run calculators, converters and text tools."),
}
for name, (title, desc) in STATIC.items():
    body = "<section class='content'>" + read(os.path.join(ROOT, "pages", f"{name}.html")).replace("{{SITE_NAME}}", esc(NAME)).replace("{{TOOL_COUNT}}", str(len(tools))).replace("{{MCP_COUNT}}", MCP_COUNT).replace("{{HOME_URL}}", url()).replace("{{CATEGORY_LINKS}}", "<p class='foot-cats'>" + category_links() + "</p>") + "</section>"
    write(f"{name}/index.html", page(path=f"{name}/", title=title, description=desc, body=body))
    sitemap.append((url(f"{name}/"), "2026-12-31"))  # update when the text in pages/ changes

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
# Only the MCP server runs on Cloudflare Functions; every page stays a free static file.
write("_routes.json", json.dumps({"version": 1, "include": ["/mcp"], "exclude": []}) + "\n")

print(f"Built {len(tools)} tools -> {OUT} (SITE_URL={SITE})")
