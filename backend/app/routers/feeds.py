from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Feed, FeedItem, User, UserFeedItemState
from app.schemas import (
    DiscoverIn, DiscoveredOut, FeedCreateIn, FeedOut, FeedUpdateIn, YouTubeCreateIn,
)
from app.services.auth import get_current_user
from app.services.discovery import discover_feeds
from app.services.fetcher import FeedFetchError
from app.services.refresh import refresh_feed
from app.services.youtube import (
    YouTubeResolutionError, parse_youtube_input, resolve_to_feed,
)

router = APIRouter(prefix="/feeds", tags=["feeds"])


async def _unread_count(db: AsyncSession, feed_id: str, user_id: str) -> int:
    q = (
        select(func.count())
        .select_from(UserFeedItemState)
        .join(FeedItem, FeedItem.id == UserFeedItemState.feed_item_id)
        .where(
            FeedItem.feed_id == feed_id,
            UserFeedItemState.user_id == user_id,
            UserFeedItemState.is_read.is_(False),
            UserFeedItemState.is_archived.is_(False),
        )
    )
    return (await db.execute(q)).scalar_one()


async def _to_out(db: AsyncSession, feed: Feed, user_id: str) -> FeedOut:
    out = FeedOut.model_validate(feed)
    out.unread_count = await _unread_count(db, feed.id, user_id)
    return out


@router.get("", response_model=list[FeedOut])
async def list_feeds(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Feed).where(Feed.owner_id == user.id).order_by(Feed.title))
    return [await _to_out(db, f, user.id) for f in result.scalars().all()]


@router.post("", response_model=FeedOut, status_code=201)
async def create_feed(body: FeedCreateIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    exists = await db.execute(
        select(Feed).where(Feed.owner_id == user.id, Feed.feed_url == body.feed_url)
    )
    if exists.scalar_one_or_none():
        raise HTTPException(409, "Dieser Feed ist bereits abonniert.")
    feed = Feed(
        owner_id=user.id,
        feed_url=body.feed_url,
        source_url=body.source_url or body.feed_url,
        title=body.title or body.feed_url,
        provider=body.provider,
        folder_id=body.folder_id,
        refresh_interval_minutes=body.refresh_interval_minutes,
        metadata_json=body.metadata_json,
    )
    db.add(feed)
    await db.commit()
    # Sofort initial abrufen, damit Artikel sichtbar werden
    try:
        await refresh_feed(db, feed)
    except FeedFetchError:
        pass  # Fehler ist im Feed-Status gespeichert
    return await _to_out(db, feed, user.id)


@router.post("/youtube", response_model=FeedOut, status_code=201)
async def create_youtube_feed(body: YouTubeCreateIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        parsed = parse_youtube_input(body.input)
        resolved = await resolve_to_feed(parsed)
    except YouTubeResolutionError as e:
        raise HTTPException(422, str(e))
    exists = await db.execute(
        select(Feed).where(Feed.owner_id == user.id, Feed.feed_url == resolved["feed_url"])
    )
    if exists.scalar_one_or_none():
        raise HTTPException(409, "Dieser Kanal ist bereits abonniert.")
    feed = Feed(
        owner_id=user.id,
        provider="youtube",
        feed_url=resolved["feed_url"],
        source_url=body.input,
        title=resolved.get("title") or body.input,
        folder_id=body.folder_id,
        metadata_json={"kind": parsed["kind"], "value": parsed["value"], "channel_id": resolved.get("channel_id")},
    )
    db.add(feed)
    await db.commit()
    try:
        await refresh_feed(db, feed)
    except FeedFetchError:
        pass
    return await _to_out(db, feed, user.id)


@router.post("/discover", response_model=list[DiscoveredOut])
async def discover(body: DiscoverIn, user: User = Depends(get_current_user)):
    try:
        return await discover_feeds(str(body.url))
    except FeedFetchError as e:
        raise HTTPException(422, f"Seite konnte nicht abgerufen werden: {e}")


@router.get("/{feed_id}", response_model=FeedOut)
async def get_feed(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await db.get(Feed, feed_id)
    if not feed or feed.owner_id != user.id:
        raise HTTPException(404, "Feed nicht gefunden.")
    return await _to_out(db, feed, user.id)


@router.patch("/{feed_id}", response_model=FeedOut)
async def update_feed(feed_id: str, body: FeedUpdateIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await db.get(Feed, feed_id)
    if not feed or feed.owner_id != user.id:
        raise HTTPException(404, "Feed nicht gefunden.")
    for field, value in body.model_dump(exclude_unset=True).items():
        if field in ("icon_type", "hide_shorts"):
            # Wichtig: neue Dict-Instanz erzeugen, damit SQLAlchemy die JSON-
            # Änderung zuverlässig als dirty erkennt.
            meta = dict(feed.metadata_json or {})
            meta[field] = value
            feed.metadata_json = meta
        else:
            setattr(feed, field, value)

    await db.commit()
    return await _to_out(db, feed, user.id)


@router.delete("/{feed_id}", status_code=204)
async def delete_feed(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await db.get(Feed, feed_id)
    if not feed or feed.owner_id != user.id:
        raise HTTPException(404, "Feed nicht gefunden.")
    await db.delete(feed)
    await db.commit()


@router.post("/{feed_id}/refresh", status_code=202)
async def refresh(feed_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    feed = await db.get(Feed, feed_id)
    if not feed or feed.owner_id != user.id:
        raise HTTPException(404, "Feed nicht gefunden.")
    try:
        new_items = await refresh_feed(db, feed)
    except FeedFetchError as e:
        raise HTTPException(422, f"Feed konnte nicht abgerufen werden: {e}")
    return {"new_items": new_items}


@router.post("/refresh-all", status_code=202)
async def refresh_all(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Feed).where(Feed.owner_id == user.id, Feed.enabled.is_(True)))
    total_new = 0
    for feed in result.scalars().all():
        try:
            total_new += await refresh_feed(db, feed)
        except FeedFetchError:
            continue
    return {"new_items": total_new}
