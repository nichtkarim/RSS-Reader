"""SSRF-Schutz und sicheres HTTP-Fetching für Feeds."""
import ipaddress
import socket
from urllib.parse import urlparse

import httpx

from app.config import settings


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
    try:
        infos = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80),
                                   proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise FeedFetchError("Hostname konnte nicht aufgelöst werden.")
    for info in infos:
        ip_str = str(info[4][0])
        if _is_blocked_ip(ip_str):
            raise FeedFetchError("Zieladresse liegt in einem privaten oder reservierten Netz (SSRF-Schutz).")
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
    validate_url(url)
    headers = {"User-Agent": settings.user_agent, "Accept-Encoding": "gzip, deflate"}
    if etag:
        headers["If-None-Match"] = etag
    if last_modified:
        headers["If-Modified-Since"] = last_modified

    limit = max_bytes or settings.max_feed_bytes
    async with httpx.AsyncClient(
        timeout=settings.fetch_timeout,
        follow_redirects=True,
        max_redirects=5,
    ) as client:
        try:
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
        except httpx.TimeoutException:
            raise FeedFetchError("Zeitüberschreitung beim Abruf.")
        except httpx.HTTPError as e:
            raise FeedFetchError(f"Netzwerkfehler: {type(e).__name__}")
