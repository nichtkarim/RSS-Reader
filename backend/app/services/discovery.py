"""Feed-Discovery: findet RSS/Atom/JSON-Feeds auf einer Website."""
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from app.services.fetcher import fetch_url, FeedFetchError

FEED_LINK_TYPES = {
    "application/rss+xml": "rss",
    "application/atom+xml": "atom",
    "application/feed+json": "json_feed",
    "application/json": "json_feed",
}


async def discover_feeds(url: str) -> list[dict]:
    """Sucht im HTML nach Feed-Link-Elementen. Kein dauerhaftes Scraping."""
    try:
        status, content, headers, final_url = await fetch_url(url, max_bytes=10 * 1024 * 1024)
    except FeedFetchError:
        raise

    content_type = headers.get("content-type", "")
    # Falls die URL selbst schon ein Feed ist
    if any(t in content_type for t in ("xml", "rss", "atom")) or content.lstrip()[:5] == b"<?xml":
        return [{"title": final_url, "url": final_url, "type": "rss"}]
    if content.lstrip()[:1] == b"{":
        return [{"title": final_url, "url": final_url, "type": "json_feed"}]

    soup = BeautifulSoup(content.decode("utf-8", "replace"), "html.parser")
    found: list[dict] = []
    seen: set[str] = set()
    for link in soup.find_all("link", rel=lambda v: v and "alternate" in v):
        typ = (link.get("type") or "").lower()
        href = link.get("href")
        if not href or typ not in FEED_LINK_TYPES:
            continue
        abs_url = urljoin(final_url, href)
        if abs_url in seen:
            continue
        seen.add(abs_url)
        found.append({
            "title": link.get("title") or f"{FEED_LINK_TYPES[typ].upper()}-Feed",
            "url": abs_url,
            "type": FEED_LINK_TYPES[typ],
        })
    return found
