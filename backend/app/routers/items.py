from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import get_db
from app.models import Feed, FeedItem, User, UserFeedItemState
from app.schemas import BulkActionIn, FeedRef, ItemOut, ItemStateIn, StateOut
from app.services.auth import get_current_user

router = APIRouter(prefix="/items", tags=["items"])


def _to_out(item: FeedItem, state: UserFeedItemState | None) -> ItemOut:
    return ItemOut(
        id=item.id, feed_id=item.feed_id, external_id=item.external_id, guid=item.guid,
        title=item.title, author=item.author, summary=item.summary,
        content_html=item.content_html, content_text=item.content_text,
        canonical_url=item.canonical_url, media_type=item.media_type,
        media_url=item.media_url, thumbnail_url=item.thumbnail_url,
        published_at=item.published_at, created_at=item.created_at, updated_at=item.updated_at,
        feed=FeedRef(id=item.feed.id, title=item.feed.title, icon_url=item.feed.icon_url, provider=item.feed.provider) if item.feed else None,
        state=StateOut.model_validate(state) if state else None,
    )


@router.get("")
async def list_items(
    filter: str = Query("all", pattern="^(all|unread|starred|archived)$"),
    feed_id: str | None = None,
    folder_id: str | None = None,
    search: str | None = None,
    media_type: str | None = None,
    provider: str | None = None,
    sort: str = Query("newest", pattern="^(newest|oldest|feed_name|recently_imported)$"),
    limit: int = Query(50, ge=1, le=200),
    cursor: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(FeedItem, UserFeedItemState)
        .join(Feed, Feed.id == FeedItem.feed_id)
        .outerjoin(
            UserFeedItemState,
            (UserFeedItemState.feed_item_id == FeedItem.id) & (UserFeedItemState.user_id == user.id),
        )
        .options(selectinload(FeedItem.feed))
        .where(Feed.owner_id == user.id)
    )
    if filter == "unread":
        q = q.where(func.coalesce(UserFeedItemState.is_read, False).is_(False),
                    func.coalesce(UserFeedItemState.is_archived, False).is_(False))
    elif filter == "starred":
        q = q.where(UserFeedItemState.is_starred.is_(True),
                    func.coalesce(UserFeedItemState.is_archived, False).is_(False))
    elif filter == "archived":
        q = q.where(UserFeedItemState.is_archived.is_(True))
    else:
        q = q.where(func.coalesce(UserFeedItemState.is_archived, False).is_(False))

    if feed_id:
        q = q.where(FeedItem.feed_id == feed_id)
    if folder_id:
        q = q.where(Feed.folder_id == folder_id)
    if media_type:
        q = q.where(FeedItem.media_type == media_type)
    if provider:
        q = q.where(Feed.provider == provider)
    if search:
        like = f"%{search}%"
        q = q.where(
            FeedItem.title.ilike(like) | FeedItem.summary.ilike(like)
            | FeedItem.content_text.ilike(like) | FeedItem.author.ilike(like)
        )

    if sort == "oldest":
        q = q.order_by(FeedItem.published_at.asc().nulls_last(), FeedItem.id)
    elif sort == "feed_name":
        q = q.order_by(Feed.title, FeedItem.published_at.desc().nulls_last())
    elif sort == "recently_imported":
        q = q.order_by(FeedItem.created_at.desc(), FeedItem.id)
    else:
        q = q.order_by(FeedItem.published_at.desc().nulls_last(), FeedItem.id)

    # einfache Cursor-Pagination über Offset-Cursor
    offset = int(cursor) if cursor and cursor.isdigit() else 0
    result = await db.execute(q.offset(offset).limit(limit + 1))
    rows = result.all()
    has_more = len(rows) > limit
    rows = rows[:limit]
    next_cursor = str(offset + limit) if has_more else None
    return {
        "items": [_to_out(item, state) for item, state in rows],
        "next_cursor": next_cursor,
    }


@router.get("/{item_id}", response_model=ItemOut)
async def get_item(item_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(FeedItem).options(selectinload(FeedItem.feed)).where(FeedItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    if not item or item.feed.owner_id != user.id:
        raise HTTPException(404, "Artikel nicht gefunden.")
    state = (await db.execute(
        select(UserFeedItemState).where(
            UserFeedItemState.feed_item_id == item_id, UserFeedItemState.user_id == user.id)
    )).scalar_one_or_none()
    return _to_out(item, state)


async def _apply_state(db: AsyncSession, user_id: str, item_id: str, patch: ItemStateIn) -> UserFeedItemState:
    state = (await db.execute(
        select(UserFeedItemState).where(
            UserFeedItemState.feed_item_id == item_id, UserFeedItemState.user_id == user_id)
    )).scalar_one_or_none()
    if not state:
        state = UserFeedItemState(user_id=user_id, feed_item_id=item_id)
        db.add(state)
    now = datetime.now(timezone.utc)
    data = patch.model_dump(exclude_unset=True)
    if "is_read" in data:
        state.is_read = data["is_read"]
        state.read_at = now if data["is_read"] else None
    if "is_starred" in data:
        state.is_starred = data["is_starred"]
        state.starred_at = now if data["is_starred"] else None
    if "is_archived" in data:
        state.is_archived = data["is_archived"]
        state.archived_at = now if data["is_archived"] else None
    return state


@router.patch("/{item_id}/state", response_model=ItemOut)
async def set_state(item_id: str, body: ItemStateIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(FeedItem).options(selectinload(FeedItem.feed)).where(FeedItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    if not item or item.feed.owner_id != user.id:
        raise HTTPException(404, "Artikel nicht gefunden.")

    # Entspeichern eines alten Artikels → Bestätigung erforderlich
    if body.is_starred is False and not body.confirm and item.published_at:
        from datetime import timedelta
        age = datetime.now(timezone.utc) - item.published_at
        if age > timedelta(days=30):
            from fastapi.responses import JSONResponse
            return JSONResponse(
                status_code=409,
                content={
                    "error": {
                        "code": "CONFIRM_UNSTAR_OLD",
                        "message": "Dieser Artikel ist über 30 Tage alt. Ohne Speicherung wird er bei der nächsten Aktualisierung gelöscht. Trotzdem entspeichern?",
                        "details": {"item_id": item_id, "action": "unstar"},
                        "request_id": "n/a",
                    }
                },
            )

    state = await _apply_state(db, user.id, item_id, body)
    await db.commit()
    return _to_out(item, state)


@router.post("/bulk-action", status_code=204)
async def bulk_action(body: BulkActionIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    patch_map = {
        "mark_read": ItemStateIn(is_read=True),
        "mark_unread": ItemStateIn(is_read=False),
        "star": ItemStateIn(is_starred=True),
        "unstar": ItemStateIn(is_starred=False),
        "archive": ItemStateIn(is_archived=True),
        "unarchive": ItemStateIn(is_archived=False),
    }
    patch = patch_map.get(body.action)
    if not patch:
        raise HTTPException(422, "Unbekannte Aktion.")
    for item_id in body.ids:
        item = await db.get(FeedItem, item_id)
        if item:
            feed = await db.get(Feed, item.feed_id)
            if feed and feed.owner_id == user.id:
                await _apply_state(db, user.id, item_id, patch)
    await db.commit()
