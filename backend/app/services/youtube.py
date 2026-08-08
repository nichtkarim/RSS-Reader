"""YouTube-Quellenauflösung: @Handle, Kanal-ID, Playlist → RSS-Feed-URL.

Nutzt ausschließlich öffentliche YouTube-RSS-Feeds (keine Scraping-Umgehung).
Optional: YouTube Data API v3 für Handle→Kanal-ID-Auflösung (serverseitiger API-Key).
"""
import re

import httpx

from app.config import settings
from app.services.fetcher import fetch_url, FeedFetchError

CHANNEL_ID_RE = re.compile(r"^UC[\w-]{22}$")
PLAYLIST_ID_RE = re.compile(r"^(PL|UU|LL|RD|OL)[\w-]+$")
HANDLE_URL_RE = re.compile(r"youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)/@([\w.-]+)(?:[/?#]|$)", re.IGNORECASE)
CHANNEL_URL_RE = re.compile(r"youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)/channel/(UC[\w-]{22})(?:[/?#]|$)", re.IGNORECASE)
PLAYLIST_URL_RE = re.compile(r"[?&]list=((?:PL|UU|LL|RD|OL)[\w-]+)", re.IGNORECASE)


class YouTubeResolutionError(Exception):
    pass


def parse_youtube_input(raw: str) -> dict:
    """Erkennt den Eingabetyp und liefert Wert + ggf. direkte Feed-URL."""
    v = raw.strip()
    if m := re.match(r"^@([\w.-]+)$", v):
        return {"kind": "handle", "value": m.group(1)}
    if CHANNEL_ID_RE.match(v):
        return {"kind": "channel_id", "value": v}
    if PLAYLIST_ID_RE.match(v):
        return {"kind": "playlist_id", "value": v}
    if m := CHANNEL_URL_RE.search(v):
        return {"kind": "channel_id", "value": m.group(1)}
    if m := HANDLE_URL_RE.search(v):
        return {"kind": "handle", "value": m.group(1)}
    if m := re.search(r"youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)/c/([\w.-]+)(?:[/?#]|$)", v, re.IGNORECASE):
        return {"kind": "handle", "value": m.group(1)}
    if m := re.search(r"youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)/user/([\w.-]+)(?:[/?#]|$)", v, re.IGNORECASE):
        return {"kind": "user", "value": m.group(1)}
    if m := PLAYLIST_URL_RE.search(v):
        return {"kind": "playlist_id", "value": m.group(1)}
    if "youtube.com/feeds/videos.xml" in v:
        return {"kind": "rss_url", "value": v}
    raise YouTubeResolutionError(
        "Eingabe nicht erkannt. Beispiele: @Handle, UC…, PL…/UU…/LL…/RD…/OL…, Kanal- oder Playlist-URL."
    )


def feed_url_for(parsed: dict) -> str | None:
    """Direkte RSS-Feed-URL, sofern ohne weitere Auflösung möglich."""
    kind, value = parsed["kind"], parsed["value"]
    if kind == "channel_id":
        return f"https://www.youtube.com/feeds/videos.xml?channel_id={value}"
    if kind == "playlist_id":
        return f"https://www.youtube.com/feeds/videos.xml?playlist_id={value}"
    if kind == "user":
        return f"https://www.youtube.com/feeds/videos.xml?user={value}"
    if kind == "rss_url":
        return value
    return None


async def resolve_handle_to_channel_id(handle: str) -> str:
    """Löst @Handle → Kanal-ID auf.

    1) YouTube Data API v3 (wenn YOUTUBE_API_KEY gesetzt)
    2) Kanal-HTML-Seite mit Browser-User-Agent (canonical link, og:url, channelId)
    """
    if settings.youtube_api_key:
        try:
            async with httpx.AsyncClient(timeout=settings.fetch_timeout) as client:
                resp = await client.get(
                    "https://www.googleapis.com/youtube/v3/channels",
                    params={"part": "id", "forHandle": handle, "key": settings.youtube_api_key},
                )
                data = resp.json()
                items = data.get("items") or []
                if items:
                    return items[0]["id"]
        except Exception:
            pass

    # Öffentliche Kanalseite: CONSENT + SOCS Cookies verhindern den Consent-Wall
    url = f"https://www.youtube.com/@{handle}"
    try:
        async with httpx.AsyncClient(
            timeout=settings.fetch_timeout, follow_redirects=True,
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
            },
            cookies={"CONSENT": "YES+cb", "SOCS": "CAI"},
        ) as client:
            resp = await client.get(url)
            if resp.status_code >= 400:
                raise YouTubeResolutionError(f"Kanal @{handle} nicht erreichbar (HTTP {resp.status_code}).")
            html = resp.text
    except httpx.HTTPError as e:
        raise YouTubeResolutionError(f"Kanal @{handle} nicht erreichbar: {e}")
    except Exception:
        raise YouTubeResolutionError(f"Unerwarteter Fehler beim Abruf von @{handle}.")

    # canonical link oder og:url: …youtube.com/channel/UC…
    m = re.search(r'(?:canonical|og:url).*?channel/(UC[\w-]{22})', html)
    if m:
        return m.group(1)
    # channelId im JSON (ytInitialData)
    m = re.search(r'"channelId":"(UC[\w-]{22})"', html)
    if m:
        return m.group(1)
    # externalId
    m = re.search(r'"externalId":"(UC[\w-]{22})"', html)
    if m:
        return m.group(1)

    raise YouTubeResolutionError(f"Kanal-ID für @{handle} konnte nicht ermittelt werden.")


async def resolve_to_feed(parsed: dict) -> dict:
    """Liefert {feed_url, title, channel_id?, kind, value}."""
    url = feed_url_for(parsed)
    if parsed["kind"] == "handle":
        channel_id = await resolve_handle_to_channel_id(parsed["value"])
        url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
        return {
            "feed_url": url, "channel_id": channel_id,
            "title": f"@{parsed['value']}", **parsed,
        }
    if not url:
        raise YouTubeResolutionError("Keine Feed-URL ableitbar.")
    return {"feed_url": url, "title": parsed["value"], **parsed}
