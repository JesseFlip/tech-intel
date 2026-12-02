from datetime import UTC, datetime

from intel_pipeline.ai_news_rss_fetcher import parse_feed, parse_published, select_recent

NOW = datetime(2026, 12, 2, 12, 0, tzinfo=UTC)

RSS = b"""<?xml version="1.0"?>
<rss version="2.0"><channel>
  <item><title>Fresh</title><link>https://x.test/fresh</link>
    <description>&lt;p&gt;New model&lt;/p&gt;</description>
    <pubDate>Tue, 01 Dec 2026 09:00:00 +0000</pubDate></item>
  <item><title>Stale</title><link>https://x.test/stale</link>
    <description>Old news</description>
    <pubDate>Mon, 27 Apr 2026 09:00:00 +0000</pubDate></item>
  <item><title>Undated</title><link>https://x.test/undated</link></item>
</channel></rss>"""

ATOM = b"""<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry><title>Atom item</title><link href="https://y.test/a"/>
    <summary>Summary</summary><published>2026-12-02T08:00:00Z</published></entry>
</feed>"""


def test_parse_published_handles_rss_and_atom_formats():
    assert parse_published("Tue, 01 Dec 2026 09:00:00 +0000") == datetime(2026, 12, 1, 9, tzinfo=UTC)
    assert parse_published("2026-12-02T08:00:00Z") == datetime(2026, 12, 2, 8, tzinfo=UTC)
    assert parse_published("not a date") is None
    assert parse_published(None) is None


def test_parse_feed_strips_html_and_reads_dates():
    items = parse_feed(RSS)
    assert [i["title"] for i in items] == ["Fresh", "Stale", "Undated"]
    assert items[0]["description"] == "New model"
    assert items[2]["published"] is None
    atom = parse_feed(ATOM)
    assert atom[0]["link"] == "https://y.test/a"
    assert atom[0]["published"] == datetime(2026, 12, 2, 8, tzinfo=UTC)


def test_select_recent_drops_stale_and_undated_items_newest_first():
    items = [{**i, "source": "rss"} for i in parse_feed(RSS)] + [{**i, "source": "atom"} for i in parse_feed(ATOM)]
    picked = select_recent(items, num_items=4, max_age_days=3, now=NOW)
    assert [i["title"] for i in picked] == ["Atom item", "Fresh"]


def test_select_recent_caps_items_per_source():
    base = datetime(2026, 12, 2, tzinfo=UTC)
    items = [
        {"title": f"t{n}", "link": f"https://z.test/{n}", "source": "one", "published": base}
        for n in range(5)
    ]
    assert len(select_recent(items, num_items=4, max_age_days=3, now=NOW, per_source=2)) == 2
