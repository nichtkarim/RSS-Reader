import socket

import pytest

from app.services import fetcher
from app.services.fetcher import DNS_RETRY_ATTEMPTS, FeedFetchError, validate_url


@pytest.fixture(autouse=True)
def clear_dns_cache():
    fetcher._dns_cache.clear()


def _public_info() -> list[tuple]:
    return [
        (
            socket.AF_INET,
            socket.SOCK_STREAM,
            socket.IPPROTO_TCP,
            "",
            ("8.8.8.8", 443),
        )
    ]


def test_validate_url_retries_dns_and_succeeds(monkeypatch):
    calls = {"n": 0}

    def fake_getaddrinfo(*args, **kwargs):
        calls["n"] += 1
        if calls["n"] < DNS_RETRY_ATTEMPTS:
            raise socket.gaierror("temporary failure in name resolution")
        return _public_info()

    monkeypatch.setattr(socket, "getaddrinfo", fake_getaddrinfo)

    out = validate_url("https://example.com/feed.xml")
    assert out == "https://example.com/feed.xml"
    assert calls["n"] == DNS_RETRY_ATTEMPTS


def test_validate_url_dns_failure_after_retries(monkeypatch):
    calls = {"n": 0}

    def always_fail(*args, **kwargs):
        calls["n"] += 1
        raise socket.gaierror("name or service not known")

    monkeypatch.setattr(socket, "getaddrinfo", always_fail)

    with pytest.raises(FeedFetchError, match="Hostname konnte nicht aufgelöst werden"):
        validate_url("https://example.com/feed.xml")

    assert calls["n"] == DNS_RETRY_ATTEMPTS


def test_validate_url_uses_cached_dns_on_transient_failure(monkeypatch):
    def always_public(*args, **kwargs):
        return _public_info()

    monkeypatch.setattr(socket, "getaddrinfo", always_public)
    validate_url("https://example.com/feed.xml")

    calls = {"n": 0}

    def always_fail(*args, **kwargs):
        calls["n"] += 1
        raise socket.gaierror("temporary failure in name resolution")

    monkeypatch.setattr(socket, "getaddrinfo", always_fail)

    out = validate_url("https://example.com/feed.xml")
    assert out == "https://example.com/feed.xml"
    assert calls["n"] == DNS_RETRY_ATTEMPTS
