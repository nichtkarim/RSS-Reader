"""Tests für den periodischen Feed-Scheduler (Backoff & Fälligkeit)."""
from datetime import datetime, timedelta, timezone

from app.models import Feed
from app.services.scheduler import (
    MAX_BACKOFF_MINUTES,
    effective_interval_minutes,
    is_due,
)


def _feed(**overrides) -> Feed:
    feed = Feed(
        id="f1",
        owner_id="u1",
        title="Test",
        source_url="https://example.com",
        feed_url="https://example.com/feed.xml",
        refresh_interval_minutes=60,
        consecutive_errors=0,
        enabled=True,
    )
    for key, value in overrides.items():
        setattr(feed, key, value)
    return feed


NOW = datetime(2026, 8, 2, 12, 0, 0, tzinfo=timezone.utc)


class TestEffectiveInterval:
    def test_base_interval_without_errors(self):
        assert effective_interval_minutes(_feed(refresh_interval_minutes=60)) == 60

    def test_backoff_doubles_per_consecutive_error(self):
        assert effective_interval_minutes(_feed(refresh_interval_minutes=60, consecutive_errors=1)) == 120
        assert effective_interval_minutes(_feed(refresh_interval_minutes=60, consecutive_errors=2)) == 240
        assert effective_interval_minutes(_feed(refresh_interval_minutes=15, consecutive_errors=3)) == 120

    def test_backoff_is_capped(self):
        assert effective_interval_minutes(
            _feed(refresh_interval_minutes=1440, consecutive_errors=10)
        ) == MAX_BACKOFF_MINUTES

    def test_none_interval_falls_back_to_default(self):
        assert effective_interval_minutes(_feed(refresh_interval_minutes=None)) == 60


class TestIsDue:
    def test_never_checked_is_due(self):
        assert is_due(_feed(last_checked_at=None, next_refresh_at=None), NOW)

    def test_disabled_feed_is_never_due(self):
        assert not is_due(_feed(enabled=False, last_checked_at=None, next_refresh_at=None), NOW)

    def test_next_refresh_in_future_is_not_due(self):
        feed = _feed(next_refresh_at=NOW + timedelta(minutes=30))
        assert not is_due(feed, NOW)

    def test_next_refresh_in_past_is_due(self):
        feed = _feed(next_refresh_at=NOW - timedelta(minutes=1))
        assert is_due(feed, NOW)

    def test_legacy_without_next_refresh_uses_last_checked(self):
        feed = _feed(
            next_refresh_at=None,
            last_checked_at=NOW - timedelta(minutes=61),
            refresh_interval_minutes=60,
        )
        assert is_due(feed, NOW)

    def test_legacy_recently_checked_is_not_due(self):
        feed = _feed(
            next_refresh_at=None,
            last_checked_at=NOW - timedelta(minutes=30),
            refresh_interval_minutes=60,
        )
        assert not is_due(feed, NOW)

    def test_naive_datetime_is_treated_as_utc(self):
        naive_past = (NOW - timedelta(hours=2)).replace(tzinfo=None)
        feed = _feed(next_refresh_at=naive_past)
        assert is_due(feed, NOW)
