"""Feed-Refresh-Service: holt und speichert neue Artikel."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Feed, FeedItem, UserFeedItemState
from app.services.feed_parser import parse_feed
from app.services.fetcher import fetch_url, FeedFetchError

# Beim Erstimport nur Items der letzten 7 Tage speichern
INITIAL_WINDOW_DAYS = 7
# Items älter als 30 Tage automatisch löschen (hält DB schlank)
CLEANUP_AFTER_DAYS = 30


async def refresh_feed(db: AsyncSession, feed: Feed) -> int:
    """Aktualisiert einen Feed. Returns Anzahl neuer Artikel."""
    feed.last_checked_at = datetime.now(timezone.utc)
    try:
        status, content, headers, final_url = await fetch_url(
            feed.feed_url, etag=feed.etag, last_modified=feed.last_modified
        )
    except FeedFetchError as e:
        feed.last_error_at = datetime.now(timezone.utc)
        feed.last_error_message = str(e)
        feed.consecutive_errors += 1
        await db.commit()
        raise

    if status == 304:
        feed.last_success_at = datetime.now(timezone.utc)
        feed.last_error_message = None
        feed.consecutive_errors = 0
        await db.commit()
        return 0

    if headers.get("etag"):
        feed.etag = headers["etag"]
    if headers.get("last-modified"):
        feed.last_modified = headers["last-modified"]
    if final_url != feed.feed_url:
        feed.feed_url = final_url

    parsed = parse_feed(content, feed.feed_url)

    # Feed-Metadaten aktualisieren
    if not feed.title or feed.title == feed.source_url:
        feed.title = parsed.title
    if not feed.description:
        feed.description = parsed.description
    if not feed.website_url:
        feed.website_url = parsed.website_url
    if not feed.icon_url:
        feed.icon_url = parsed.icon_url
    if not feed.image_url:
        feed.image_url = parsed.image_url
    if not feed.language:
        feed.language = parsed.language

    # Feed-Typ erkennen und in metadata_json speichern
    meta = feed.metadata_json or {}
    if "feed_type" not in meta:
        # Podcast-Erkennung: viele Audio-Enclosures oder itunes-Tags
        audio_count = sum(1 for it in parsed.items if it.media_type == "audio")
        total = len(parsed.items)
        is_podcast = audio_count > 0 and (audio_count / max(total, 1)) > 0.3
        meta["feed_type"] = "podcast" if is_podcast else parsed.feed_type
        meta["audio_ratio"] = round(audio_count / max(total, 1), 2)
        feed.metadata_json = meta

    # Nutzeroption: YouTube-Shorts beim Import überspringen
    hide_shorts = bool((feed.metadata_json or {}).get("hide_shorts"))

    existing = set(
        (await db.execute(
            select(FeedItem.dedupe_key).where(FeedItem.feed_id == feed.id)
        )).scalars().all()
    )
    is_initial = len(existing) == 0
    cutoff = datetime.now(timezone.utc) - timedelta(days=INITIAL_WINDOW_DAYS)

    new_count = 0
    for item in parsed.items:
        if item.dedupe_key in existing:
            continue
        if hide_shorts and item.is_short:
            continue
        # Beim Erstimport: nur Items der letzten 7 Tage aufnehmen
        if is_initial and item.published_at and item.published_at < cutoff:
            continue
        db_item = FeedItem(
            feed_id=feed.id,
            external_id=item.external_id,
            guid=item.guid,
            dedupe_key=item.dedupe_key,
            title=item.title,
            author=item.author,
            summary=item.summary,
            content_html=item.content_html,
            content_text=item.content_text,
            canonical_url=item.canonical_url,
            media_type=item.media_type,
            media_url=item.media_url,
            thumbnail_url=item.thumbnail_url,
            published_at=item.published_at,
            raw_payload_json={"is_short": item.is_short},
            content_hash=item.content_hash,
        )
        db.add(db_item)
        await db.flush()
        db.add(UserFeedItemState(user_id=feed.owner_id, feed_item_id=db_item.id))
        new_count += 1

    # Auto-Cleanup: Items älter als CLEANUP_AFTER_DAYS Tage löschen,
    # aber NUR wenn sie NICHT gespeichert (starred) sind.
    cleanup_cutoff = datetime.now(timezone.utc) - timedelta(days=CLEANUP_AFTER_DAYS)
    old_items = await db.execute(
        select(FeedItem.id).where(
            FeedItem.feed_id == feed.id,
            FeedItem.published_at.isnot(None),
            FeedItem.published_at < cleanup_cutoff,
        )
    )
    old_ids = old_items.scalars().all()
    if old_ids:
        # IDs der gespeicherten Items ausschließen
        starred = await db.execute(
            select(UserFeedItemState.feed_item_id).where(
                UserFeedItemState.feed_item_id.in_(old_ids),
                UserFeedItemState.is_starred.is_(True),
            )
        )
        starred_ids = set(starred.scalars().all())
        purge_ids = [oid for oid in old_ids if oid not in starred_ids]
        if purge_ids:
            await db.execute(
                delete(UserFeedItemState).where(UserFeedItemState.feed_item_id.in_(purge_ids))
            )
            await db.execute(
                delete(FeedItem).where(FeedItem.id.in_(purge_ids))
            )

    feed.last_success_at = datetime.now(timezone.utc)
    feed.last_error_message = None
    feed.consecutive_errors = 0
    await db.commit()
    return new_count
