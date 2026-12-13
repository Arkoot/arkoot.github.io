# UtilNest plan

Goal: a free static utils site on GitHub Pages. A cloud agent adds a new, SEO-ready util every few hours. Small ads (AdSense) pay for it later.

## Status (2026-12-13)
Step 1 done, step 2 partly done.

- Python 3.12 installed at `D:\Python312`.
- 14 utils built and tested in the browser:
  - Developer: JSON formatter, JSON error finder and fixer, XML formatter, URL encode/decode, JWT decoder, Base64
  - Security: AES encrypt/decrypt, hash generator (MD5, SHA), password generator
  - Text: word counter, text case converter
  - Converters: Unix timestamp, JSON/CSV
  - Generators: UUID
- Site shell: home page with search, About, Privacy, 404, favicon, sitemap.xml, robots.txt, JSON-LD.
- `build.py` fails the build on thin or badly formed pages, so the agent can't ship junk.

## How to run locally
```
D:\Python312\python.exe build.py          # builds into _site/
cd _site && D:\Python312\python.exe -m http.server 8000
```

## Remaining steps (one at a time, on your go)
2. **Deploy workflow.** Add `.github/workflows/deploy.yml` that runs `build.py` and publishes to Pages on every push to `main`.
3. **Write `AGENT.md`**, the routine's playbook:
   - Read `tools.json` so it never repeats an idea.
   - Pick a high-search-intent util that runs fully client-side.
   - Add the fragment and registry entry (keyword title, meta description, FAQs, 250+ words of how-to).
   - Run `build.py`, and commit and push only if it passes.
   - Cap each run at one util, and no ads or tracking code inside utils.
4. **Create the GitHub repo.** You run `gh auth login`, then I create the repo and push.
5. **Go live and get indexed.** Enable Pages, set `SITE_URL`, submit `sitemap.xml` to Google Search Console and Bing Webmaster Tools.
6. **Create the cloud routine** that runs every few hours.
7. **Ads, later.** Apply for AdSense once there are about 20 or more quality utils and some traffic. Then put your publisher id in `config.json`.

## Ideas for the next utils (the agent will pick from a list like this)
Regex tester, text diff checker, remove duplicate lines, lorem ipsum generator, HTML encode/decode, color converter (HEX/RGB/HSL), SQL formatter, YAML to JSON, JSON to YAML, Markdown preview, number base converter, age calculator, percentage calculator, BMI calculator, loan/EMI calculator, unit converters, QR code generator, slug generator, cron expression explainer.

## SEO decisions already baked in
- One page per util at `/tools/<slug>/`, with a keyword title, a unique description and a canonical URL.
- Real written content and an FAQ on every page.
- Internal links through related tools and category sections.
- Fast pages with no frameworks, no external scripts and no layout shift.

## Risks
- Shipping a util every few hours may look like low-quality content to Google. Start at about 4 per day.
- A `github.io` domain ranks fine but looks less trusted. A cheap custom domain later would help.
- AdSense approval needs original content and the privacy page.
