from intel_pipeline.number_verifier import NumberVerifier, verify_macro


def _statuses(report):
    return {v["metric"]: v["status"] for v in report["verdicts"]}


def test_market_values_are_range_checked():
    dashboard = {
        "yield_curve": {"ten_year": 4.5, "two_year": 4.0, "spread": 0.5, "inverted": False},
        "markets": {
            "vix": {"value": 18.0},
            "sp500": {"value": 6500.0},
            "dollar_broad": {"value": 9999.0},  # unit slip: must be refuted
        },
    }
    statuses = _statuses(verify_macro(dashboard, NumberVerifier(enable_llm=False)))
    assert statuses["vix"] == "verified"
    assert statuses["sp500"] == "verified"
    assert statuses["dollar_broad"] == "refuted"
