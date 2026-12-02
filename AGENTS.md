# AGENTS.md — Tech & Finance Intelligence Digest

> Instructions for autonomous coding agents (Antigravity, Claude Code, Cursor, etc.) working in this repository. This project blends AI, Cybersecurity, and Financial Market intelligence into a daily automated digest. Read this file in full before planning any task.

---

## 1. Mission

You are working on the **Tech & Finance Intelligence Digest** — a unified platform that provides high-signal news across three critical pillars:
- **AI & Emerging Tech:** Model releases, technical breakthroughs, policy shifts.
- **Cybersecurity:** CVEs, active breaches, federal mandates, defensive trends.
- **Financial Markets:** Daily market overview, tech sector stock trends, and AI-driven market analysis.

**Primary user:** one technical reader who already knows the field. Optimize for signal density, not breadth.
**Non-goals:** SEO content farms, listicles, generic explainers, marketing copy, multi-tenant features.

---

## 2. Repo shape (read before doing anything)

```
/
├── .github/workflows/
│   ├── deploy.yml              # npm ci + build, deploys to Pages on push to main
│   ├── daily-intel-update.yml  # cron 06:00 UTC: tests, runs pipeline, commits JSON
│   └── update-intel.yml        # repository_dispatch: external writer for cyber/ai JSON
├── pipeline/                   # Python pipeline — self-contained (see pipeline/README.md)
│   ├── pyproject.toml / uv.lock
│   ├── src/intel_pipeline/     # update_intel.py (entry), otx_fetcher, ai_news_rss_fetcher,
│   │                           # fred_fetcher, number_verifier
│   └── tests/
├── public/                     # pipeline output, served as static JSON
│   ├── cyber-intel.json, ai-intel.json, macro-data.json, verification-report.json
│   └── archives/{cyber-intel,ai-news}/YYYY-MM-DD.json + index.json
├── src/                        # React app (Intelligence dashboard + Idea Lab)
└── AGENTS.md, README.md, SETUP.md
```

**Critical rule:** the pipeline lives entirely under `pipeline/`. Python tooling, dependencies, lint config, and tests stay scoped to that directory. The React app at the root never imports from `pipeline/` and never runs Python. The only thing the frontend reads from the pipeline is JSON files in `public/`.

---

## 3. Operating principles (read every task)

1. **Plan before you build.** For any task larger than a single-file edit, output a 3–7 bullet plan and stop. Wait for approval unless explicitly told to "just ship it."
2. **Smallest viable change.** Prefer a 20-line patch over a 200-line refactor.
3. **No silent scope creep.** New dependency, env var, or external service → call it out before adding it.
4. **Real over mocked.** Don't stub a function and call it done.
5. **Cite sources in code.** APIs change.
6. **Fail loud.** No bare `except:`. No swallowed errors. Use the logger.
7. **Stay in your lane.** A frontend task does not touch `pipeline/`. A pipeline task does not touch `src/`.

---

## 4. Technical Architecture

### Pipeline (`pipeline/`)
- **Cyber:** AlienVault OTX pulses from the last 3 days.
- **AI:** RSS/Atom feeds; only items published in the last 3 days, newest first, max 2 per source.
- **Macro & markets:** FRED. Market tiles use daily closes (VIXCLS, SP500, DTWEXBGS), i.e. ~1 business-day lag.
- **Verification:** `number_verifier.py` range-checks every number and recomputes derived ones; a refuted macro value is nulled, never published.
- **No fabricated data, ever.** No hard-coded fallback prices, no simulated ticks, no placeholder headlines. Missing data is `null` in JSON and `--` in the UI.
- Do not scrape sites that block automated clients, and never spoof headers to get around bot protection.

### Frontend (`src/`)
- **Framework:** React 19 + Vite (JavaScript). **Styling:** Tailwind CSS.
- **Data loading:** fetches the JSON files above at runtime; no third-party CORS proxies, no browser-side calls to market data sites.

---

## 5. The Data Contract (`public/`)

`cyber-intel.json` / `ai-intel.json` — array of:
```json
{ "title": "...", "content": "...", "linkText": "...", "url": "https://...", "verification": "verified", "published": "2026-12-01T09:00:00Z" }
```
(`published` is set on AI items only.)

`macro-data.json`:
```json
{
  "inflation": { "cpi": { "value": 0, "yoy": 0, "date": "YYYY-MM-DD" }, "core_pce": { "...": "same" } },
  "labor": { "unemployment_rate": 0, "date": "" },
  "fed_policy": { "funds_rate": 0, "date": "" },
  "yield_curve": { "ten_year": 0, "two_year": 0, "spread": 0, "inverted": false, "date": "" },
  "sentiment": { "consumer_sentiment": 0, "date": "" },
  "markets": {
    "vix":          { "value": 0, "previous": 0, "change_pct": 0, "date": "", "series_id": "VIXCLS" },
    "sp500":        { "...": "same, SP500" },
    "dollar_broad": { "...": "same, DTWEXBGS" }
  },
  "last_updated": "ISO-8601 Z",
  "_verification": { "status_counts": {}, "consistency_issues": [], "llm_adversary": false }
}
```
Any value, or a whole `markets` entry, may be `null`.

---

## 6. Pipeline Tech Stack & Conventions

- **Language:** Python 3.12+. Type hints mandatory.
- **Package manager:** `uv`.
- **HTTP client:** `httpx`.
- **Lint:** `ruff` (config in `pipeline/pyproject.toml`).
- **Tests:** `pytest`, no network (use `httpx.MockTransport`).

---

## 7. Workflows & Deployment

- **`deploy.yml`**: `npm ci`, build, deploy to GitHub Pages on push to `main`.
- **`daily-intel-update.yml`**: runs pipeline tests, then the pipeline; commits whichever feeds succeeded. The run fails if any feed failed.
- **Secrets:** `OTX_API_KEY`, `FRED_API_KEY` (required); `ANTHROPIC_API_KEY` (optional verifier tier). Keys are passed as env vars only.

---

## 8. Definition of Done

- Code lints clean (`ruff` for Python, ESLint for JS).
- New code has tests.
- Public functions have docstrings.
- A real run was executed (`uv run ...` or `npm run build`) and output is sane.
- If the JSON contract changed, both pipeline and frontend were updated.

---

*Last updated: 2026-12-02. (Synced with the code that actually runs; Gemini/digest design removed.)*
