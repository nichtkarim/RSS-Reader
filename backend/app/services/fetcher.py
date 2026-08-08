"""SSRF-Schutz und sicheres HTTP-Fetching für Feeds."""
import asyncio
import ipaddress
import re
import socket
import time
from urllib.parse import urlparse

import httpx

from app.config import settings


# DNS kann bei manchen Providern kurzzeitig flappen; daher bewusst etwas
# großzügiger als typische HTTP-Retries.
DNS_RETRY_ATTEMPTS = 5
FETCH_RETRY_ATTEMPTS = 5
RETRY_BASE_DELAY_SECONDS = 0.8
DNS_CACHE_TTL_SECONDS = 15 * 60

# Hostname -> (expiry_monotonic, public_ips)
_dns_cache: dict[str, tuple[float, list[str]]] = {}


def _is_transient_dns_text(message: str) -> bool:
    msg = message.lower()
    patterns = (
        "name or service not known",
        "temporary failure in name resolution",
        "nodename nor servname provided, or not known",
        "failed to resolve host",
        "could not resolve host",
        "hostname konnte nicht aufgelöst werden",
    )
    return any(p in msg for p in patterns)


def _is_transient_dns_error(exc: BaseException) -> bool:
    if isinstance(exc, socket.gaierror):
        return True
    return _is_transient_dns_text(str(exc))


class FeedFetchError(Exception):
    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


def _is_blocked_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return (
        ip.is_private or ip.is_loopback or ip.is_link_local
        or ip.is_multicast or ip.is_reserved or ip.is_unspecified
    )


def validate_url(url: str) -> str:
    """Validiert eine Feed-URL und blockt private/reservierte Ziele (SSRF-Schutz)."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise FeedFetchError("Nur http(s)-URLs sind erlaubt.")
    if not parsed.hostname:
        raise FeedFetchError("Ungültige URL.")
    if settings.allow_private_networks:
        return url
    # DNS auflösen und jede resultierende IP prüfen (DNS-Rebinding-Schutz)
    host = parsed.hostname.lower()
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    cache_key = f"{parsed.scheme}:{host}:{port}"

    infos = None
    for attempt in range(1, DNS_RETRY_ATTEMPTS + 1):
        try:
            infos = socket.getaddrinfo(
                host,
                port,
                proto=socket.IPPROTO_TCP,
            )
            break
        except socket.gaierror:
            if attempt >= DNS_RETRY_ATTEMPTS:
                now = time.monotonic()
                cached = _dns_cache.get(cache_key)
                if cached and cached[0] > now and cached[1]:
                    for ip_str in cached[1]:
                        if _is_blocked_ip(ip_str):
                            raise FeedFetchError("Zieladresse liegt in einem privaten oder reservierten Netz (SSRF-Schutz).")
                    return url
                raise FeedFetchError("Hostname konnte nicht aufgelöst werden.")
    if infos is None:
        raise FeedFetchError("Hostname konnte nicht aufgelöst werden.")

    public_ips: list[str] = []
    for info in infos:
        ip_str = str(info[4][0])
        if _is_blocked_ip(ip_str):
            raise FeedFetchError("Zieladresse liegt in einem privaten oder reservierten Netz (SSRF-Schutz).")
        public_ips.append(ip_str)

    if public_ips:
        _dns_cache[cache_key] = (time.monotonic() + DNS_CACHE_TTL_SECONDS, list(dict.fromkeys(public_ips)))

    return url


async def fetch_url(
    url: str,
    etag: str | None = None,
    last_modified: str | None = None,
    max_bytes: int | None = None,
) -> tuple[int, bytes, httpx.Headers, str]:
    """Holt eine URL mit Conditional-Request-Unterstützung und Größenlimit.

    Returns: (status_code, content, headers, final_url)
    """
    headers = {"User-Agent": settings.user_agent, "Accept-Encoding": "gzip, deflate"}
    if etag:
        headers["If-None-Match"] = etag
    if last_modified:
        headers["If-Modified-Since"] = last_modified

    limit = max_bytes or settings.max_feed_bytes
    for attempt in range(1, FETCH_RETRY_ATTEMPTS + 1):
        try:
            validate_url(url)
            async with httpx.AsyncClient(
                timeout=settings.fetch_timeout,
                follow_redirects=True,
                max_redirects=5,
            ) as client:
                async with client.stream("GET", url, headers=headers) as resp:
                    # Auch die finale (Redirect-)URL validieren
                    final_url = str(resp.url)
                    if final_url != url:
                        validate_url(final_url)
                    if resp.status_code == 304:
                        return 304, b"", resp.headers, final_url
                    if resp.status_code >= 400:
                        raise FeedFetchError(f"HTTP {resp.status_code}", resp.status_code)
                    chunks: list[bytes] = []
                    size = 0
                    async for chunk in resp.aiter_bytes(64 * 1024):
                        size += len(chunk)
                        if size > limit:
                            raise FeedFetchError("Antwort überschreitet das Größenlimit.")
                        chunks.append(chunk)
                    return resp.status_code, b"".join(chunks), resp.headers, final_url
        except FeedFetchError as e:
            is_transient_dns = _is_transient_dns_text(str(e))
            if is_transient_dns and attempt < FETCH_RETRY_ATTEMPTS:
                await asyncio.sleep(RETRY_BASE_DELAY_SECONDS * attempt)
                continue
            raise
        except httpx.TimeoutException as e:
            if attempt < FETCH_RETRY_ATTEMPTS:
                await asyncio.sleep(RETRY_BASE_DELAY_SECONDS * attempt)
                continue
            raise FeedFetchError("Zeitüberschreitung beim Abruf.") from e
        except httpx.ConnectError as e:
            if _is_transient_dns_error(e) and attempt < FETCH_RETRY_ATTEMPTS:
                await asyncio.sleep(RETRY_BASE_DELAY_SECONDS * attempt)
                continue
            raise FeedFetchError(f"Netzwerkfehler: {type(e).__name__}") from e
        except httpx.HTTPError as e:
            raise FeedFetchError(f"Netzwerkfehler: {type(e).__name__}") from e

    raise FeedFetchError("Hostname konnte nicht aufgelöst werden.")
