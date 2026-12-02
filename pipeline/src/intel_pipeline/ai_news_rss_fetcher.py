"""
AI News Fetcher using RSS/Atom feeds.

Fetches recent AI news from several RSS sources and transforms it into the
dashboard item format. Only items published within ``max_age_days`` are kept,
so an old article that a feed still lists can never show up as today's news.
Archiving is handled by the orchestrator (update_intel.py).
"""

import logging
import re
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from typing import Any
from xml.etree import ElementTree as ET

import httpx

logger = logging.getLogger(__name__)

ATOM = "{http://www.w3.org/2005/Atom}"

# RSS Feed sources for AI news
RSS_FEEDS = [
    {"name": "TechCrunch AI", "url": "https://techcrunch.com/tag/artificial-intelligence/feed/", "priority": 1},
    {"name": "VentureBeat AI", "url": "https://venturebeat.com/category/ai/feed/", "priority": 2},
    {"name": "The Verge AI", "url": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", "priority": 3},
    {
        "name": "MIT Technology Review AI",
        "url": "https://www.technologyreview.com/topic/artificial-intelligence/feed",
        "priority": 4,
    },
]


def parse_published(text: str | None) -> datetime | None:
    """Parse an RSS (RFC 2822) or Atom (ISO 8601) timestamp into an aware UTC datetime.

    Returns None when the value is missing or unparseable.
    """
    if not text:
        return None
    text = text.strip()
    try:
        dt = parsedate_to_datetime(text)
    except (TypeError, ValueError):
        try:
            dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _clean(text: str | None, limit: int = 300) -> str:
    return re.sub(r"<[^>]+>", "", text or "").strip()[:limit]


def parse_feed(content: bytes) -> list[dict[str, Any]]:
    """Parse RSS 2.0 or Atom XML into raw items with a ``published`` datetime (or None)."""
    root = ET.fromstring(content)
    items: list[dict[str, Any]] = []

    for item in root.findall(".//item"):
        title, link = item.findtext("title"), item.findtext("link")
        if title and link:
            items.append({
                "title": title.strip(),
                "description": _clean(item.findtext("description")),
                "link": link.strip(),
                "published": parse_published(item.findtext("pubDate")),
            })

    for entry in root.findall(f".//{ATOM}entry"):
        title = entry.findtext(f"{ATOM}title")
        link_elem = entry.find(f"{ATOM}link")
        if title and link_elem is not None:
            items.append({
                "title": title.strip(),
                "description": _clean(entry.findtext(f"{ATOM}summary")),
                "link": link_elem.get("href", ""),
                "published": parse_published(
                    entry.findtext(f"{ATOM}published") or entry.findtext(f"{ATOM}updated")
                ),
            })
    return items


def select_recent(
    items: list[dict[str, Any]],
    num_items: int,
    max_age_days: int,
    now: datetime | None = None,
    per_source: int = 2,
) -> list[dict[str, Any]]:
    """Keep only dated items newer than ``max_age_days``, newest first.

    ``items`` must carry a ``source`` key; at most ``per_source`` items are taken
    from any one source so a single outlet can't fill the whole feed.
    """
    cutoff = (now or datetime.now(UTC)) - timedelta(days=max_age_days)
    fresh = [i for i in items if i["published"] is not None and i["published"] >= cutoff]
    fresh.sort(key=lambda i: i["published"], reverse=True)

    picked: list[dict[str, Any]] = []
    seen_links: set[str] = set()
    per: dict[str, int] = {}
    for item in fresh:
        if item["link"] in seen_links or per.get(item["source"], 0) >= per_source:
            continue
        picked.append(item)
        seen_links.add(item["link"])
        per[item["source"]] = per.get(item["source"], 0) + 1
        if len(picked) == num_items:
            break
    return picked


class AINewsRSSFetcher:
    """Fetches AI news from RSS feeds."""

    def __init__(self, timeout: int = 30, max_age_days: int = 3):
        self.max_age_days = max_age_days
        self.client = httpx.Client(timeout=timeout, follow_redirects=True)

    def fetch_feed(self, feed_url: str) -> list[dict[str, Any]]:
        """Fetch and parse a single feed. Returns [] (and logs) if the feed is unavailable."""
        try:
            response = self.client.get(feed_url)
            response.raise_for_status()
            return parse_feed(response.content)
        except (httpx.HTTPError, ET.ParseError) as e:
            logger.error("Error fetching feed %s: %s", feed_url, e)
            return []

    def fetch_ai_news(self, num_items: int = 4) -> list[dict[str, str]]:
        """Fetch recent AI news from all sources in dashboard format.

        Args:
            num_items: Number of news items to return

        Returns:
            List of dashboard items (title, content, linkText, url, published)
        """
        logger.info("Fetching AI news from %d RSS sources...", len(RSS_FEEDS))
        all_items: list[dict[str, Any]] = []
        for feed in sorted(RSS_FEEDS, key=lambda x: x["priority"]):
            items = self.fetch_feed(feed["url"])
            logger.info("Got %d items from %s", len(items), feed["name"])
            all_items.extend({**i, "source": feed["name"]} for i in items)

        recent = select_recent(all_items, num_items, self.max_age_days)
        if len(recent) < num_items:
            logger.warning(
                "Only %d AI items published in the last %d days (wanted %d)",
                len(recent), self.max_age_days, num_items,
            )

        return [
            {
                "title": item["title"],
                "content": item["description"] or "Latest AI news and developments.",
                "linkText": "Read Full Article →",
                "url": item["link"],
                "published": item["published"].isoformat().replace("+00:00", "Z"),
            }
            for item in recent
        ]
