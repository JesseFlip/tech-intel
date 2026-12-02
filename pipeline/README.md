# Intel Pipeline

Daily pipeline that writes the dashboard's JSON feeds. See `../SETUP.md` for the overview.

```
src/intel_pipeline/
├── update_intel.py         # entry point / orchestrator (writes feeds, archives, verification report)
├── otx_fetcher.py          # cyber: AlienVault OTX pulses
├── ai_news_rss_fetcher.py  # AI: RSS/Atom feeds, recency-filtered
├── fred_fetcher.py         # macro + daily market closes from FRED
└── number_verifier.py      # range checks / recomputation; optional Claude "adversary" tier
tests/                      # pytest, no network
```

```bash
uv sync
uv run pytest -q
uv run ruff check src tests
uv run python -m intel_pipeline.update_intel --help
```

API keys are read from the environment only (`OTX_API_KEY`, `FRED_API_KEY`, `ANTHROPIC_API_KEY`).

**Note on the LLM verifier tier:** `number_verifier.py` uses the `anthropic` SDK when
`ANTHROPIC_API_KEY` is set, but `anthropic` is not a dependency, so that tier is currently
always off (deterministic checks only). Adding it means an API call per checked number on
every daily run.
