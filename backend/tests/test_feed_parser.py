import pytest

from app.services.feed_parser import parse_feed, strip_tracking, parse_date, sanitize_html

RSS2 = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>Testblog</title><link>https://blog.example.com</link><description>Ein Blog</description>
<item><title>Artikel Eins</title><link>https://blog.example.com/1?utm_source=x</link>
<guid>post-1</guid><pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate>
<description>&lt;p&gt;Hallo Welt&lt;/p&gt;</description></item>
<item><title>Podcast Episode</title><link>https://blog.example.com/2</link>
<guid>post-2</guid><pubDate>Tue, 02 Jan 2024 10:00:00 GMT</pubDate>
<enclosure url="https://cdn.example.com/ep.mp3" type="audio/mpeg" length="123"/></item>
</channel></rss>"""

ATOM = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Atom Feed</title><link href="https://atom.example.com"/>
<entry><title>Atom Artikel</title><link href="https://atom.example.com/a"/>
<id>urn:uuid:1234</id><updated>2024-03-01T12:00:00Z</updated>
<content type="html">&lt;p&gt;Atom Inhalt&lt;/p&gt;</content></entry>
</feed>"""

JSON_FEED = b"""{
  "version": "https://jsonfeed.org/version/1.1",
  "title": "JSON Blog",
  "home_page_url": "https://json.example.com",
  "items": [{"id": "j1", "url": "https://json.example.com/1", "title": "JSON Artikel",
             "content_text": "Inhalt", "date_published": "2024-02-01T08:00:00Z"}]
}"""

YOUTUBE_RSS = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">
<title>Kanal</title>
<entry><yt:videoId>dQw4w9WgXcQ</yt:videoId><title>Video Titel</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"/>
<id>yt:video:dQw4w9WgXcQ</id><published>2024-01-05T00:00:00+00:00</published>
<author><name>Testkanal</name></author></entry>
</feed>"""

YOUTUBE_RSS_WITH_SHORT = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">
<title>Kanal</title>
<entry><yt:videoId>aaaaaaaaaaa</yt:videoId><title>Normales Video</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=aaaaaaaaaaa"/>
<id>yt:video:aaaaaaaaaaa</id><published>2024-01-05T00:00:00+00:00</published>
<author><name>Testkanal</name></author></entry>
<entry><yt:videoId>bbbbbbbbbbb</yt:videoId><title>Lustiger Clip #shorts</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=bbbbbbbbbbb"/>
<id>yt:video:bbbbbbbbbbb</id><published>2024-01-06T00:00:00+00:00</published>
<author><name>Testkanal</name></author></entry>
<entry><yt:videoId>ccccccccccc</yt:videoId><title>Drittes Video</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=ccccccccccc"/>
<id>yt:video:ccccccccccc</id><published>2024-01-07T00:00:00+00:00</published>
<summary>Schaut mal #Shorts</summary>
<author><name>Testkanal</name></author></entry>
</feed>"""


def test_parse_rss2():
    feed = parse_feed(RSS2, "https://blog.example.com/feed")
    assert feed.title == "Testblog"
    assert feed.feed_type == "rss"
    assert len(feed.items) == 2
    assert feed.items[0].title == "Artikel Eins"
    assert feed.items[0].published_at is not None
    # Tracking entfernt
    assert "utm_source" not in (feed.items[0].canonical_url or "")


def test_parse_rss2_audio_enclosure():
    feed = parse_feed(RSS2, "https://blog.example.com/feed")
    audio_item = feed.items[1]
    assert audio_item.media_type == "audio"
    assert audio_item.media_url == "https://cdn.example.com/ep.mp3"


def test_parse_atom():
    feed = parse_feed(ATOM, "https://atom.example.com/feed")
    assert feed.feed_type == "atom"
    assert feed.items[0].title == "Atom Artikel"
    assert feed.items[0].content_html and "<p>" in feed.items[0].content_html


def test_parse_json_feed():
    feed = parse_feed(JSON_FEED, "https://json.example.com/feed.json")
    assert feed.feed_type == "json_feed"
    assert feed.title == "JSON Blog"
    assert feed.items[0].external_id == "j1"


def test_youtube_item_detection():
    feed = parse_feed(YOUTUBE_RSS, "https://www.youtube.com/feeds/videos.xml?channel_id=UCx")
    item = feed.items[0]
    assert item.media_type == "video"
    assert "dQw4w9WgXcQ" in (item.media_url or "")
    assert item.thumbnail_url and "i.ytimg.com" in item.thumbnail_url
    assert item.is_short is False


def test_youtube_shorts_detection():
    feed = parse_feed(YOUTUBE_RSS_WITH_SHORT, "https://www.youtube.com/feeds/videos.xml?channel_id=UCx")
    normal, short_title, short_desc = feed.items
    assert normal.is_short is False
    # #shorts im Titel
    assert short_title.is_short is True
    # #Shorts (case-insensitiv) in der Beschreibung
    assert short_desc.is_short is True


def test_dedupe_key_stable():
    a = parse_feed(RSS2, "https://blog.example.com/feed").items[0].dedupe_key
    b = parse_feed(RSS2, "https://blog.example.com/feed").items[0].dedupe_key
    assert a == b


def test_sanitize_removes_scripts():
    assert "script" not in (sanitize_html('<p>ok</p><script>alert(1)</script>') or "")


def test_strip_tracking():
    assert strip_tracking("https://x.de/a?fbclid=1&id=2") == "https://x.de/a?id=2"


def test_parse_date_formats():
    assert parse_date("Mon, 01 Jan 2024 10:00:00 GMT") is not None
    assert parse_date("2024-01-01T10:00:00Z") is not None
    assert parse_date("kein datum") is None
