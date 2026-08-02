"""Feed-Parsing: RSS 2.0, RSS 1.0/RDF, Atom, JSON Feed — tolerant und sanitisiert."""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from urllib.parse import urljoin, urlparse, urlunparse, parse_qsl, urlencode

import bleach
import feedparser
from dateutil import parser as dateparser

ALLOWED_TAGS = [
    "p", "br", "a", "ul", "ol", "li", "blockquote", "pre", "code", "em", "strong",
    "h1", "h2", "h3", "h4", "img", "figure", "figcaption", "table", "thead", "tbody",
    "tr", "td", "th", "hr", "span", "div",
]
ALLOWED_ATTRS = {"a": ["href", "title"], "img": ["src", "alt", "title"], "*": []}

TRACKING_RE = re.compile(r"^(utm_|fbclid|gclid|mc_|ref$)", re.I)
YOUTUBE_RE = re.compile(
    r"(?:youtube\.com/watch\?.*v=|youtu\.be/|youtube\.com/shorts/|youtube\.com/embed/)([A-Za-z0-9_-]{11})"
)
# Shorts-Heuristik: YouTube-RSS-Feeds markieren Shorts über #short(s)-Hashtags
# in Titel oder Beschreibung. (Das RSS-Format selbst unterscheidet nicht.)
SHORTS_HASHTAG_RE = re.compile(r"#shorts?\b", re.I)


@dataclass
class ParsedItem:
    external_id: str | None
    guid: str | None
    dedupe_key: str
    title: str
    author: str | None
    summary: str | None
    content_html: str | None
    content_text: str | None
    canonical_url: str | None
    media_type: str
    media_url: str | None
    thumbnail_url: str | None
    published_at: datetime | None
    content_hash: str
    is_short: bool = False


@dataclass
class ParsedFeed:
    title: str
    description: str | None
    website_url: str | None
    icon_url: str | None
    image_url: str | None
    language: str | None
    feed_type: str
    items: list[ParsedItem] = field(default_factory=list)


def sanitize_html(html: str | None) -> str | None:
    if not html:
        return None
    return bleach.clean(html, tags=ALLOWED_TAGS, attributes=ALLOWED_ATTRS, strip=True)


def html_to_text(html: str | None) -> str | None:
    if not html:
        return None
    text = bleach.clean(html, tags=[], strip=True)
    return re.sub(r"\s+", " ", text).strip() or None


def strip_tracking(url: str | None) -> str | None:
    if not url:
        return None
    try:
        p = urlparse(url)
        qs = [(k, v) for k, v in parse_qsl(p.query) if not TRACKING_RE.match(k)]
        return urlunparse(p._replace(query=urlencode(qs)))
    except Exception:
        return url


def parse_date(value) -> datetime | None:
    if not value:
        return None
    try:
        if hasattr(value, "tm_year"):  # time.struct_time
            import time as _time
            return datetime.fromtimestamp(_time.mktime(value), tz=timezone.utc)
        dt = dateparser.parse(str(value))
        if dt and dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


def _content_hash(*parts: str | None) -> str:
    h = hashlib.sha256()
    for part in parts:
        h.update((part or "").encode("utf-8", "replace"))
        h.update(b"\x00")
    return h.hexdigest()


def _detect_media(entry, base_url: str) -> tuple[str, str | None, str | None]:
    """Returns (media_type, media_url, thumbnail_url)."""
    media_url = None
    thumbnail = None
    media_type = "article"

    # Enclosures
    for enc in entry.get("enclosures", []) or []:
        href = enc.get("href", "")
        typ = enc.get("type", "")
        if not href:
            continue
        abs_href = urljoin(base_url, href)
        if typ.startswith("audio/") or re.search(r"\.(mp3|m4a|ogg|opus|wav)(\?|$)", href, re.I):
            return "audio", abs_href, thumbnail
        if typ.startswith("video/") or re.search(r"\.(mp4|webm|mov)(\?|$)", href, re.I):
            media_type, media_url = "video", abs_href
        elif typ.startswith("image/") and not thumbnail:
            thumbnail = abs_href

    # Media RSS
    for m in entry.get("media_content", []) or []:
        u = m.get("url")
        if u and m.get("medium") == "video" and not media_url:
            media_type, media_url = "video", u
        if u and not thumbnail and (m.get("medium") == "image" or m.get("type", "").startswith("image/")):
            thumbnail = u
    for t in entry.get("media_thumbnail", []) or []:
        if t.get("url") and not thumbnail:
            thumbnail = t["url"]

    # itunes:image (Podcast Thumbnail)
    itunes = entry.get("itunes_image", {}) or {}
    if isinstance(itunes, dict) and itunes.get("href") and not thumbnail:
        thumbnail = itunes["href"]
    elif isinstance(itunes, str) and not thumbnail:
        thumbnail = itunes

    # YouTube-Erkennung über Links
    link = entry.get("link", "") or ""
    yt = YOUTUBE_RE.search(link) or YOUTUBE_RE.search(entry.get("id", "") or "")
    if yt:
        media_type = "video"
        media_url = f"https://www.youtube.com/watch?v={yt.group(1)}"
        thumbnail = thumbnail or f"https://i.ytimg.com/vi/{yt.group(1)}/hqdefault.jpg"

    # Fallback: erstes Bild aus content_html oder summary extrahieren
    if not thumbnail:
        for field in ("content", "summary_detail", "description"):
            data = entry.get(field, "")
            if isinstance(data, list):
                data = data[0].get("value", "") if data else ""
            elif isinstance(data, dict):
                data = data.get("value", "") if data else ""
            if isinstance(data, str):
                img_match = re.search(r'<img[^>]+src="([^"]+)"', data, re.I)
                if img_match:
                    thumbnail = urljoin(base_url, img_match.group(1))
                    break

    return media_type, media_url, thumbnail


def parse_feed(content: bytes, feed_url: str) -> ParsedFeed:
    """Parst RSS/Atom via feedparser oder JSON Feed; tolerant gegenüber Fehlern."""
    # JSON Feed?
    head = content.lstrip()[:1]
    if head == b"{":
        return _parse_json_feed(content, feed_url)
    return _parse_xml_feed(content, feed_url)


def _parse_json_feed(content: bytes, feed_url: str) -> ParsedFeed:
    data = json.loads(content.decode("utf-8", "replace"))
    result = ParsedFeed(
        title=data.get("title") or feed_url,
        description=data.get("description"),
        website_url=data.get("home_page_url"),
        icon_url=data.get("favicon"),
        image_url=data.get("icon"),
        language=data.get("language"),
        feed_type="json_feed",
    )
    for item in data.get("items", []):
        ext_id = item.get("id")
        link = strip_tracking(item.get("url") or item.get("external_url"))
        content_html = sanitize_html(item.get("content_html"))
        content_text = item.get("content_text") or html_to_text(item.get("content_html"))
        media_type = "article"
        media_url = None
        for att in item.get("attachments", []) or []:
            mt = att.get("mime_type", "")
            if mt.startswith("audio/"):
                media_type, media_url = "audio", att.get("url")
                break
            if mt.startswith("video/"):
                media_type, media_url = "video", att.get("url")
        dedupe = _content_hash(ext_id, link, item.get("title"))
        result.items.append(ParsedItem(
            external_id=ext_id, guid=ext_id, dedupe_key=dedupe,
            title=item.get("title") or "(Ohne Titel)",
            author=(item.get("author") or {}).get("name") if isinstance(item.get("author"), dict) else item.get("author"),
            summary=item.get("summary"),
            content_html=content_html, content_text=content_text,
            canonical_url=link, media_type=media_type, media_url=media_url,
            thumbnail_url=item.get("image") or item.get("banner_image"),
            published_at=parse_date(item.get("date_published")),
            content_hash=_content_hash(item.get("title"), content_text),
        ))
    return result


def _parse_xml_feed(content: bytes, feed_url: str) -> ParsedFeed:
    parsed = feedparser.parse(content)
    f = parsed.feed
    version = (parsed.version or "").lower()
    feed_type = "atom" if version.startswith("atom") else ("rss" if "rss" in version or "rdf" in version else "rss")

    icon = None
    image = None
    if f.get("image"):
        image = f["image"].get("href") or f["image"].get("url")
    icon = f.get("icon") or f.get("logo")

    result = ParsedFeed(
        title=(f.get("title") or feed_url).strip(),
        description=f.get("subtitle") or f.get("description"),
        website_url=f.get("link"),
        icon_url=icon,
        image_url=image,
        language=f.get("language"),
        feed_type=feed_type,
    )

    for entry in parsed.entries:
        link = strip_tracking(entry.get("link"))
        guid = entry.get("id") or entry.get("guid")
        content_html = None
        if entry.get("content"):
            content_html = entry["content"][0].get("value")
        elif entry.get("summary_detail", {}).get("type", "").startswith("text/html"):
            content_html = entry.get("summary")
        content_html = sanitize_html(content_html)
        summary = html_to_text(entry.get("summary")) if not content_html else None
        content_text = html_to_text(content_html) or summary

        media_type, media_url, thumbnail = _detect_media(entry, feed_url)
        published = parse_date(
            entry.get("published_parsed") or entry.get("updated_parsed")
            or entry.get("published") or entry.get("updated")
        )
        # YouTube-Shorts-Heuristik: /shorts/ URL oder #short(s)-Hashtag
        title_raw = entry.get("title") or ""
        desc_raw = entry.get("summary") or ""
        link_raw = entry.get("link") or ""
        id_raw = entry.get("id") or ""
        is_short = bool(
            ("/shorts/" in link_raw.lower())
            or ("/shorts/" in id_raw.lower())
            or (
                media_url and "youtube.com" in media_url
                and (SHORTS_HASHTAG_RE.search(title_raw) or SHORTS_HASHTAG_RE.search(desc_raw))
            )
        )
        # Deduplizierung: external_id > guid > kanonische URL > Content-Hash
        dedupe = _content_hash(guid, link, entry.get("title"), content_text)[:64]
        if guid:
            dedupe = hashlib.sha256(guid.encode()).hexdigest()[:64]
        elif link:
            dedupe = hashlib.sha256(link.encode()).hexdigest()[:64]

        result.items.append(ParsedItem(
            external_id=guid, guid=guid, dedupe_key=dedupe,
            title=(entry.get("title") or "(Ohne Titel)").strip(),
            author=entry.get("author"),
            summary=(summary or (content_text[:300] if content_text else None)),
            content_html=content_html, content_text=content_text,
            canonical_url=link, media_type=media_type, media_url=media_url,
            thumbnail_url=thumbnail, published_at=published,
            content_hash=_content_hash(entry.get("title"), content_text),
            is_short=is_short,
        ))
    return result
