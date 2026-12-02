import httpx

from intel_pipeline.fred_fetcher import FREDFetcher


def _fetcher_with(observations: list[dict[str, str]], status: int = 200) -> FREDFetcher:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params["series_id"] == "VIXCLS"
        return httpx.Response(status, json={"observations": observations})

    fetcher = FREDFetcher(api_key="test")
    fetcher.client = httpx.Client(transport=httpx.MockTransport(handler))
    return fetcher


def test_change_is_computed_against_previous_valid_observation():
    fetcher = _fetcher_with([
        {"date": "2026-12-01", "value": "22.0"},
        {"date": "2026-11-30", "value": "."},  # holiday gap must be skipped
        {"date": "2026-11-27", "value": "20.0"},
    ])
    result = fetcher.fetch_series_with_change("VIXCLS")
    assert result["value"] == 22.0
    assert result["previous"] == 20.0
    assert result["date"] == "2026-12-01"
    assert round(result["change_pct"], 6) == 10.0


def test_returns_none_instead_of_inventing_a_value():
    assert _fetcher_with([{"date": "2026-12-01", "value": "22.0"}]).fetch_series_with_change("VIXCLS") is None
    assert _fetcher_with([], status=500).fetch_series_with_change("VIXCLS") is None
