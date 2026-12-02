# Setup

## How it works

A GitHub Actions cron (`.github/workflows/daily-intel-update.yml`, 06:00 UTC) runs the
Python pipeline in `pipeline/`, which writes static JSON into `public/` and commits it.
Every push to `main` rebuilds the React app and deploys it to GitHub Pages
(`.github/workflows/deploy.yml`). The browser only reads those JSON files.

| File | Source | Contents |
|---|---|---|
| `public/cyber-intel.json` | AlienVault OTX (last 3 days) | Threat pulses |
| `public/ai-intel.json` | RSS: TechCrunch, VentureBeat, The Verge, MIT Tech Review (last 3 days) | AI news |
| `public/macro-data.json` | FRED | Inflation, labor, Fed funds, yield curve, sentiment, and daily closes for VIX, S&P 500 and the broad dollar index (`markets`) |
| `public/archives/{cyber-intel,ai-news}/` | pipeline | One file per day + `index.json` |
| `public/verification-report.json` | pipeline | Results of the number-verification gate |

## Secrets (Settings → Secrets and variables → Actions)

| Secret | Required | Used for |
|---|---|---|
| `OTX_API_KEY` | yes | Cyber feed — https://otx.alienvault.com (Settings → API Integration) |
| `FRED_API_KEY` | yes | Macro + market data — https://fred.stlouisfed.org/docs/api/api_key.html |
| `ANTHROPIC_API_KEY` | no | Optional LLM tier of the number verifier (also needs the `anthropic` package; see `pipeline/README.md`) |

## Run locally

```bash
cd pipeline
uv sync
uv run pytest -q
uv run ruff check src tests
export OTX_API_KEY=... FRED_API_KEY=...
uv run python -m intel_pipeline.update_intel --output-dir ../public   # or --macro-only / --ai-only / --cyber-only
```

```bash
npm ci
npm run lint
npm run dev
```

## Failure behavior

If any feed fails, the update step exits non-zero (the Actions run goes red). Feeds that
did succeed are still committed. A total FRED outage never overwrites the previous
`macro-data.json`. The UI shows `--` for any missing number — it never substitutes a
placeholder value.
