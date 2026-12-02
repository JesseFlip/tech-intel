import json

from intel_pipeline.update_intel import IntelUpdateOrchestrator


class _EmptyFRED:
    """Stands in for FREDFetcher when every request failed."""

    def fetch_macro_dashboard(self):
        return {
            "inflation": {"cpi": {"value": None, "yoy": None, "date": ""}},
            "labor": {"unemployment_rate": None},
            "fed_policy": {"funds_rate": None},
            "yield_curve": {"ten_year": None, "two_year": None},
            "sentiment": {"consumer_sentiment": None},
            "markets": {"vix": None, "sp500": None, "dollar_broad": None},
        }


def test_total_fred_outage_fails_and_keeps_previous_file(tmp_path):
    previous = {"yield_curve": {"ten_year": 4.5}}
    (tmp_path / "macro-data.json").write_text(json.dumps(previous))

    orch = IntelUpdateOrchestrator(output_dir=tmp_path, verify_llm=False)
    orch.fred_fetcher = _EmptyFRED()

    assert orch.update_macro_data() is False
    assert json.loads((tmp_path / "macro-data.json").read_text()) == previous
