import pytest

from app.services.fetcher import validate_url, FeedFetchError
from app.services.youtube import parse_youtube_input, feed_url_for, YouTubeResolutionError


def test_ssrf_blocks_non_http():
    with pytest.raises(FeedFetchError):
        validate_url("file:///etc/passwd")
    with pytest.raises(FeedFetchError):
        validate_url("ftp://example.com/feed")


def test_ssrf_blocks_private_hosts():
    for url in ("http://localhost/feed", "http://127.0.0.1/x", "http://[::1]/x",
                "http://169.254.169.254/latest/meta-data"):
        with pytest.raises(FeedFetchError):
            validate_url(url)


def test_youtube_parse_handle():
    assert parse_youtube_input("@Fireship") == {"kind": "handle", "value": "Fireship"}
    assert parse_youtube_input("https://www.youtube.com/@Fireship") == {"kind": "handle", "value": "Fireship"}
    assert parse_youtube_input("https://www.youtube.com/@Fireship/videos") == {"kind": "handle", "value": "Fireship"}


def test_youtube_parse_channel_id():
    cid = "UCsBjURrPoezykLs9EqgamOA"
    assert parse_youtube_input(cid)["kind"] == "channel_id"
    assert parse_youtube_input(f"https://www.youtube.com/channel/{cid}")["value"] == cid


def test_youtube_parse_playlist():
    p = parse_youtube_input("https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf")
    assert p["kind"] == "playlist_id"
    assert parse_youtube_input("https://www.youtube.com/playlist?list=UUrAXtmErZgOeiKm4sgNOknGvNjby9efdf")["kind"] == "playlist_id"


def test_youtube_feed_url():
    cid = "UCsBjURrPoezykLs9EqgamOA"
    parsed = {"kind": "channel_id", "value": cid}
    assert feed_url_for(parsed) == f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}"


def test_youtube_invalid():
    with pytest.raises(YouTubeResolutionError):
        parse_youtube_input("nur-text")
