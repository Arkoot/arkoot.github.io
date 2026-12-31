# UtilsTool plan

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

## Status update (2026-12-13, later)
- Live: https://srishidev10.github.io/ai-built-utils/ (GitHub Pages, public repo `srishidev10/ai-built-utils`). 15 utils.
- Agent loop proven by hand once (Sonnet planned, Haiku built the Regex Tester, ~75k Haiku tokens, ~1 min).
- `.github/workflows/agent.yml` exists but is **disabled** (`gh workflow disable agent.yml`) until the token budget below is built. Re-enable with `gh workflow enable agent.yml`.

## Token budget plan (to do later, waiting on the user's limit)
Facts: Pro has a 5-hour window and a weekly pool, not a daily token limit. The pipeline can't read the live plan percentage, so the cap is a token budget calibrated by measurement.

1. **Calibrate.** Read weekly usage before, run 2-3 features, read again. Result: % of the week per feature.
2. **Decide the limit** with the user, e.g. "the site may use at most X% of the weekly pool", leaving the rest for personal work. Convert to a daily token budget.
3. **Log usage.** After each agent run, append `{time, slug, tokens}` to `usage-log.json` (from the action's execution output).
4. **Gate.** Add a first step to `agent.yml`: sum the last 24h from the log; if over budget, skip the run. Cron becomes hourly; the gate spreads the work.
5. **Per-run cap.** Keep `--max-turns` low, keep specs short, Haiku does the building.
6. **Auth choice.** API key with a hard spend cap in the Anthropic Console isolates personal usage exactly. Subscription token (`claude setup-token`) shares the personal pool, so the gate is the only protection.
7. Set the secret (`gh secret set ...`), run once by hand, check the result, then re-enable the schedule.

## Calibration data (2026-12-13, Pro plan)
- Wave 1 (5 utils, Haiku ~70k tokens each, built in parallel): 5-hour window 18% -> 22%, weekly pool unchanged at 15%.
- Wave 2 (8 utils, Haiku ~70-140k each): 5-hour 22% -> 29%, weekly 15% -> 16%.
- So roughly 1% of the weekly pool per ~8 utils including planning and testing in this session. A scheduled run of 1 util is far below 1% weekly.
- 28 utils live; 4 per day would add about 0.5% of the weekly pool per day.

## Staging flow (parallel safe)
Builders write `staging/<slug>/<slug>.html` + `entry.json`, run `python scripts/validate_util.py <slug>`; the planner runs `python scripts/promote.py <slug>...`, then build + check_js + browser test, then commit and push.

## Status update (2026-12-13, end of day)
- **64 utils live** at https://srishidev10.github.io/ai-built-utils/ (sitemap 67 URLs). Every util was tested in a real browser; numeric tools were checked against hand calculations.
- Built in 5 parallel waves of Haiku builders (5, 8, 12, 12, 12 utils). Planner (Sonnet) wrote short specs in `specs/`, verified every result, promoted with `scripts/promote.py`.
- Node 20 installed via fnm (C: drive) so `scripts/check_js.py` runs a real JavaScript syntax check locally; GitHub Actions also runs it before every deploy.
- Backlog left (5 todo): random-number-generator, lorem-ipsum-generator, compound-interest-calculator, roman-numeral-converter, number-to-words. The agent refills the backlog with new ideas when fewer than 8 remain.

### Usage calibration (Pro plan)
Whole day of building 64 utils (about 4.5M Haiku tokens plus planning in this session): weekly pool 15% -> 18%. The 5-hour window peaked around 39%. So one util is roughly 0.05% of the weekly pool; 4 utils/day from the scheduled agent is about 0.2% per day.

### Still open
- Custom short address: user chose the free route: create GitHub org `utilnest` (https://github.com/organizations/new?plan=free), then transfer this repo into it and rename to `utilnest.github.io` -> https://utilnest.github.io
- Scheduled agent: `.github/workflows/agent.yml` is **disabled**. Needs a secret (API key with a spend cap recommended, or `claude setup-token`) and the token-budget gate from the plan above. User will give the limit later.
- Search Console / Bing Webmaster: submit sitemap after the address change (user verifies ownership).
- Polish ideas: SQL formatter CASE/END indentation; runway calculator shows whole months (6.7 -> 7).

## Address change (2026-12-13)
- Repo moved to the free GitHub org **Arkoot** and renamed `arkoot.github.io`: https://github.com/Arkoot/arkoot.github.io
- Site is now at the root: **https://arkoot.github.io/** (canonical links, sitemap and robots.txt all use it; 67 URLs).
- The old `srishidev10.github.io/ai-built-utils` URL does NOT redirect (404). It had no traffic yet, so nothing is lost.
- Local git remote updated. Agent workflow still disabled. Remaining open items: site brand name (still "UtilNest" in config.json), Search Console / Bing sitemap submission, scheduled agent + token budget.

## UI refresh (2026-12-13)
- Home page: hero with instant search (press `/`), animated counters, Surprise me, Tool of the day (changes daily, drawn from tools outside the Popular row), "Your tools" (favorites + recently used, stored only in the visitor's browser), Popular tools, category chips. Dark/light toggle. Header search on every page.
- "Most used first": the site has no analytics, so order comes from the curated `popular` list in `config.json` (estimated search demand), then newest first. When real traffic data exists (Search Console), reorder that list.
- New files: `assets/app.js` (all interactivity, works without JS for links and search), rewritten `assets/style.css`.

## Ads plan (max 2 per page, tool pages only, off until approved)
- Layout is ready and tested: one 300x250 box in a sticky right rail (desktop only, >=1160px; never requested on phones) and one short banner under the FAQ. No ads on home, About or Privacy.
- Turn on by putting the AdSense publisher id in `config.json` (`adsense_client`) and the two unit ids in `adsense_slots` (`side`, `bottom`). In AdSense create: a fixed 300x250 display unit for `side`, and a horizontal display unit for `bottom`. Preview before enabling: `ADSENSE_CLIENT=ca-pub-... ADSENSE_SLOT_SIDE=1 ADSENSE_SLOT_BOTTOM=2 OUT_DIR=_check python build.py`.
- Before applying: (1) AdSense generally wants a domain you own; sites on shared subdomains such as github.io are often not accepted, so plan on a custom domain once there is traffic; (2) `ads.txt` is generated automatically from the publisher id; (3) visitors in the EEA/UK need a consent banner (Google offers a free one in AdSense > Privacy & messaging); (4) privacy policy page already mentions advertising cookies.

## AI features: cost plan (researched 2026-12-13, confirm prices before building)
Claude API list prices per 1M tokens (input / output): Haiku 5.5 $0.10 / $0.50 (prompts up to 100K tokens); Sonnet 5.5 $2 / $10. Batch is 50% off but is not interactive; caching only helps prompts over ~1-4K tokens.
Typical small AI tool call (about 800 tokens in, 400 out): Haiku 5.5 about $0.0003 per call (1,000 calls = $0.28; 100,000 = $28). Sonnet 5.5 about $0.0056 per call (1,000 calls = $5.60).
Keep Haiku cost low: set effort `low` and turn thinking off, because thinking tokens bill as output.
Self-hosting: an always-on H100 costs roughly $3-5.5 per hour, about $2,300-4,000 per month, which only beats Haiku above roughly 8-14 million calls per month. Hosted open models cost about the same per token as Haiku (e.g. gpt-oss-120b $0.15 / $0.60). Recommendation: do not self-host; use the API behind a proxy and revisit if monthly spend passes a few hundred dollars.
Needed around it: a small proxy (Cloudflare Worker, free plan 100,000 requests/day) so the key never reaches the browser; Turnstile bot check; per-IP daily limit; a global daily budget kill switch; a hard monthly spend limit in the Anthropic Console; clear "this tool sends your text to an AI service" labels, and a privacy policy update (today's promise is that nothing leaves the device). API usage is billed separately from the Claude Pro subscription.
Good first AI tools (QA/PM/dev): plain-English to regex/cron/SQL, explain this regex/error, bug report from rough notes, test cases from a feature description, user story from an idea, text rewrite/summary, natural-language to API mocks.

## Free AI for visitors (decision from user 2026-12-13: no paid Claude API for the public)
Goal: AI tools that cost the visitor nothing and cost us nothing, with usage limits that are stated openly.
Options researched (confirm numbers on the providers' pages before building):
- A) Firebase AI Logic + Gemini Developer API on the free Spark plan (no billing account). Called straight from the browser, no key on the page; supports App Check (bot protection). Default per-user limit 100 requests/minute (adjustable), but the Gemini free-tier quota is per project, so all visitors share one daily pool. Exact free RPM/RPD per model are only shown in the AI Studio dashboard.
- B) Small gateway (Cloudflare Worker, free 100,000 requests/day) in front of a free model API (Gemini free tier, Cloudflare Workers AI 10,000 neurons/day free, or Groq free tier). Full control: per-visitor daily cap, site-wide daily cap, kill switch, friendly "come back tomorrow" message.
- C) Own machine running an open model (Ollama) behind a Cloudflare Tunnel. Data stays with us, but needs a PC/Mac on 24/7, small models only, a few users at a time. Rough cost: hardware $600-1,500 once plus power.
Key caveat: Gemini's free tier uses submitted content to improve Google products. The site's current promise ("nothing leaves your device") must be kept honest: AI tools need a clear label, a one-time consent, a warning not to paste secrets, and a privacy page update.
Recommended start: B with Gemini free tier (fallback Workers AI), 2-3 small tools (explain regex/error, text rewrite, bug report from notes), 5 AI uses per visitor per day, site-wide daily cap, visible "free, limited" notice.
Needs from the user: a Google account project for the Gemini free key (or Firebase project) and a free Cloudflare account. No card needed for either.

## Status update (2026-12-13, night)
- **88 utils live** at https://arkoot.github.io/ (sitemap 91 URLs). New categories: Data Science (12 tools) and AI Engineering (12 tools). Every new tool was checked against hand-computed or independently computed values (e.g. GPT-2 small = 124,439,808 parameters, t-test p-values against numerical integration).
- Weekly Pro pool: 15% at the start of the day, 22% now, for 88 utils plus research and testing.

### Pipeline readiness
- **Deploy (`deploy.yml`)**: working and proven (about 20 successful deploys today). Runs on every push to main.
- **Agent (`agent.yml`)**: enabled. Dry run on GitHub passed: checkout, Python/Node, credentials check, daily cap, pre-flight build; the Claude step and deploy trigger were skipped as designed. Not yet proven end to end because there is no credentials secret.
- Daily cap: `agent-budget.json` (4 runs/day, 1 hour minimum gap). Without a secret every scheduled run exits in about 20 seconds with a notice.
- To go live: add ONE secret (`gh secret set CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token`, or `ANTHROPIC_API_KEY`), then run the workflow once by hand (`gh workflow run agent.yml`) and check the result. Possible extra step: install the Claude GitHub App on the repo if the action asks for it. The action's docs list manual triggers as "coming soon" and show no schedule example, so the first real run is the real test.
- Backlog: 25 todo items queued (data science and AI engineering ideas included). The agent refills it when fewer than 8 remain.

### Known loose ends
- A scratch install of the Claude Code CLI was left at `D:\_cli_probe` (the safety check blocked deleting it). Safe to delete by hand.
- Site name: UtilsTool (decided 2026-12-31, live on Cloudflare Pages at https://utilstool.pages.dev/; arkoot.github.io forwards there; utilstool.dev is an optional later purchase). Search Console / Bing sitemap submission still to do. AdSense and free-AI plans are parked (see above).
