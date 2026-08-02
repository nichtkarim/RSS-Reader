"""Periodischer Hintergrund-Scheduler für Feed-Aktualisierungen.

Läuft als asyncio-Task im FastAPI-Lifespan und aktualisiert fällige Feeds
anhand ihres individuellen ``refresh_interval_minutes``. Feeds mit
Folgefehlern werden mit exponentiellem Backoff seltener geprüft.
"""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models import Feed
from app.services.fetcher import FeedFetchError
from app.services.refresh import refresh_feed

logger = logging.getLogger(__name__)

# Wie oft der Scheduler nach fälligen Feeds sucht.
TICK_SECONDS = 60
# Maximale Anzahl Feeds pro Tick (Schutz gegen Lastspitzen nach Serverstart).
MAX_FEEDS_PER_TICK = 25
# Backoff-Cap: nie seltener als alle 24 Stunden prüfen.
MAX_BACKOFF_MINUTES = 24 * 60


def effective_interval_minutes(feed: Feed, now: datetime | None = None) -> int:
    """Effektives Prüfintervall inkl. exponentiellem Fehler-Backoff.

    Verdoppelt das Intervall pro Folgefehler (2^errors), gedeckelt auf
    MAX_BACKOFF_MINUTES. Deaktivierte Feeds bekommen ein fiktives Intervall
    in der Zukunft, damit sie nie fällig werden.
    """
    if not feed.enabled:
        return MAX_BACKOFF_MINUTES * 365  # praktisch nie
    base = max(feed.refresh_interval_minutes or 60, 1)
    backoff = min(feed.consecutive_errors or 0, 10)  # 2^10 reicht locker
    return min(base * (2 ** backoff), MAX_BACKOFF_MINUTES)


def is_due(feed: Feed, now: datetime) -> bool:
    """True, wenn der Feed jetzt aktualisiert werden sollte."""
    if not feed.enabled:
        return False
    if feed.next_refresh_at is not None:
        return _as_utc(feed.next_refresh_at) <= now
    # next_refresh_at nie gesetzt (Legacy-Daten): aus last_checked_at ableiten
    if feed.last_checked_at is None:
        return True
    due_at = _as_utc(feed.last_checked_at) + timedelta(
        minutes=effective_interval_minutes(feed, now)
    )
    return due_at <= now


def _as_utc(dt: datetime) -> datetime:
    """Normalisiert naive Datetimes (z. B. aus SQLite) auf UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


async def refresh_due_feeds(
    session_factory: async_sessionmaker[AsyncSession],
    *,
    now: datetime | None = None,
    limit: int = MAX_FEEDS_PER_TICK,
) -> int:
    """Aktualisiert alle fälligen Feeds. Returns Anzahl verarbeiteter Feeds."""
    now = now or datetime.now(timezone.utc)
    async with session_factory() as db:
        result = await db.execute(
            select(Feed)
            .where(
                Feed.enabled.is_(True),
                or_(Feed.next_refresh_at.is_(None), Feed.next_refresh_at <= now),
            )
            .order_by(Feed.next_refresh_at.asc().nulls_first())
            .limit(limit)
        )
        feeds = result.scalars().all()

        processed = 0
        for feed in feeds:
            # Fehler-Backoff: trotz "fälligem" next_refresh_at das effektive
            # Intervall respektieren (Legacy-Zeilen ohne Backoff-Abbild).
            if feed.last_checked_at is not None and feed.consecutive_errors:
                earliest = _as_utc(feed.last_checked_at) + timedelta(
                    minutes=effective_interval_minutes(feed, now)
                )
                if earliest > now:
                    continue
            try:
                await refresh_feed(db, feed)
            except FeedFetchError as e:
                logger.warning("Feed %s fehlgeschlagen: %s", feed.id, e)
            except Exception:  # noqa: BLE001 – Scheduler darf nie sterben
                logger.exception("Unerwarteter Fehler beim Refresh von Feed %s", feed.id)
                feed.consecutive_errors += 1
                feed.last_error_at = now
                await db.commit()
            finally:
                feed.next_refresh_at = now + timedelta(
                    minutes=effective_interval_minutes(feed, now)
                )
                await db.commit()
            processed += 1
        return processed


async def scheduler_loop(
    session_factory: async_sessionmaker[AsyncSession],
    *,
    tick_seconds: int = TICK_SECONDS,
    stop: asyncio.Event | None = None,
) -> None:
    """Endlosschleife: prüft alle ``tick_seconds`` auf fällige Feeds."""
    logger.info("Feed-Scheduler gestartet (Tick: %ss)", tick_seconds)
    while stop is None or not stop.is_set():
        try:
            count = await refresh_due_feeds(session_factory)
            if count:
                logger.info("Feed-Scheduler: %d Feed(s) aktualisiert", count)
        except Exception:  # noqa: BLE001 – Loop muss robust bleiben
            logger.exception("Feed-Scheduler-Tick fehlgeschlagen")
        try:
            if stop is not None:
                await asyncio.wait_for(stop.wait(), timeout=tick_seconds)
            else:
                await asyncio.sleep(tick_seconds)
        except asyncio.TimeoutError:
            pass  # normaler Tick-Ablauf
    logger.info("Feed-Scheduler gestoppt")
