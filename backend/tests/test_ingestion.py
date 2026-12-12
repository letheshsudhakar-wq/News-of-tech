from datetime import datetime, timedelta, timezone
from defusedxml.common import DefusedXmlException
import httpx
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.ingestion.feed_parser import parse_feed_xml
from app.ingestion.normalize import (
    UnsafeUrlError,
    canonicalize_url,
    compute_content_hash,
    compute_url_hash,
    sanitize_text,
)
from app.ingestion.registry import PERMITTED_SOURCES
from app.ingestion.service import IngestionReport, deduplicate_batch, fetch_feed_xml
from app.main import app


RSS_FIXTURE = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Example Tech Blog</title>
    <language>en-US</language>
    <item>
      <title>Open Runtime Spec Released &amp; Benchmarked</title>
      <link>https://EXAMPLE.org/posts/runtime/?utm_source=rss&amp;b=2&amp;a=1#comments</link>
      <pubDate>Sat, 12 Dec 2026 08:00:00 GMT</pubDate>
      <dc:creator>Ada Researcher</dc:creator>
      <description><![CDATA[<script>alert('xss')</script><p>Summary of <b>open runtime</b> benchmarks.</p>]]></description>
    </item>
    <item>
      <title>Duplicate Tracking Variant</title>
      <link>https://example.org/posts/runtime?utm_medium=email</link>
      <pubDate>Sat, 12 Dec 2026 08:00:00 GMT</pubDate>
      <description>Another tracking URL pointing to the same canonical post.</description>
    </item>
    <item>
      <title>Unsafe Link Should Be Skipped</title>
      <link>https://instagram.com/p/abc123</link>
      <pubDate>Sat, 12 Dec 2026 08:00:00 GMT</pubDate>
      <description>Instagram must never be ingested.</description>
    </item>
  </channel>
</rss>
"""

ATOM_FIXTURE = b"""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <title>Engineering Atom Feed</title>
  <entry>
    <title>Battery Grid Telemetry Update</title>
    <link rel="alternate" href="https://engineering.example.com/battery-update/?fbclid=12345" />
    <published>2026-12-12T09:30:00Z</published>
    <author><name>Grid Team</name></author>
    <summary>Telemetry pipeline cuts reporting latency in half.</summary>
  </entry>
</feed>
"""


def test_permitted_source_registry_has_ten_safe_sources() -> None:
    assert len(PERMITTED_SOURCES) == 10
    for src in PERMITTED_SOURCES:
        canonical = canonicalize_url(src.feed_url)
        assert canonical.startswith("https://")
        assert "instagram.com" not in canonical


def test_canonicalize_url_strips_tracking_and_blocks_unsafe_urls() -> None:
    cleaned = canonicalize_url(
        "HTTPS://Blog.Example.COM:443/AI//Post/?utm_source=x&z=2&a=1&fbclid=99#top"
    )
    assert cleaned == "https://blog.example.com/AI/Post?a=1&z=2"

    for bad in [
        "javascript:alert(1)",
        "file:///etc/passwd",
        "http://localhost:8000/feed",
        "http://127.0.0.1/admin",
        "http://169.254.169.254/latest/meta-data",
        "https://www.instagram.com/someaccount/",
    ]:
        with pytest.raises(UnsafeUrlError):
            canonicalize_url(bad)


def test_sanitize_text_strips_scripts_html_and_truncates() -> None:
    dirty = "<style>body{}</style><script>evil()</script><p>Hello &amp; <b>world</b> from tech.</p>"
    assert sanitize_text(dirty, max_length=100) == "Hello & world from tech."

    long_text = "word " * 150
    truncated = sanitize_text(long_text, max_length=100)
    assert len(truncated) <= 100
    assert truncated.endswith("…")


def test_parse_rss_and_deduplicate_items() -> None:
    parsed = parse_feed_xml(RSS_FIXTURE, publisher="Example Tech Blog")
    # Third item (instagram.com) is rejected; first two share canonical URL
    assert len(parsed) == 2
    assert parsed[0].canonical_url == "https://example.org/posts/runtime?a=1&b=2"
    assert "alert('xss')" not in parsed[0].permitted_excerpt
    assert parsed[0].permitted_excerpt == "Summary of open runtime benchmarks."
    assert parsed[0].author == "Ada Researcher"

    # Simulate exact duplicate tracking variant (without extra a=1&b=2)
    u1 = canonicalize_url("https://example.org/posts/runtime/?utm_source=rss")
    u2 = canonicalize_url("https://example.org/posts/runtime?fbclid=abc")
    assert compute_url_hash(u1) == compute_url_hash(u2)
    assert compute_content_hash("Title ", "Pub", "Body  text") == compute_content_hash(
        "title", "pub", "body text"
    )

    unique, skipped = deduplicate_batch([parsed[0], parsed[0]])
    assert len(unique) == 1
    assert skipped == 1


def test_parse_atom_feed() -> None:
    parsed = parse_feed_xml(ATOM_FIXTURE, publisher="Engineering Atom")
    assert len(parsed) == 1
    assert parsed[0].canonical_url == "https://engineering.example.com/battery-update"
    assert parsed[0].author == "Grid Team"
    assert parsed[0].feed_format == "atom"


def test_defusedxml_blocks_xxe_billion_laughs() -> None:
    xxe_payload = b"""<?xml version="1.0"?>
    <!DOCTYPE lolz [
      <!ENTITY lol "lol">
      <!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">
    ]>
    <rss><channel><item><title>&lol2;</title></item></channel></rss>
    """
    with pytest.raises(DefusedXmlException):
        parse_feed_xml(xxe_payload, publisher="Untrusted")


def test_fetch_feed_xml_blocks_ssrf_redirect() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == "https://example.org/feed.xml":
            return httpx.Response(302, headers={"Location": "http://127.0.0.1/secret"})
        return httpx.Response(200, content=b"<rss/>")

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport, follow_redirects=True) as client:
        with pytest.raises(UnsafeUrlError):
            fetch_feed_xml("https://example.org/feed.xml", http_client=client)


def test_sources_and_protected_ingestion_endpoints(monkeypatch: pytest.MonkeyPatch) -> None:
    secret = "test-secret-for-ingestion-route-32-chars"
    test_settings = Settings(SUPABASE_JWT_SECRET=secret, DATABASE_URL=None)
    app.dependency_overrides[get_settings] = lambda: test_settings

    try:
        with TestClient(app) as client:
            # Public source registry
            sources_resp = client.get("/sources")
            assert sources_resp.status_code == 200
            assert len(sources_resp.json()) == 10

            # Unauthenticated ingestion trigger rejected
            assert client.post("/ingestion/run").status_code == 401

            # Reader role rejected
            now = datetime.now(timezone.utc)
            reader_token = jwt.encode(
                {
                    "sub": "user-1",
                    "aud": "authenticated",
                    "role": "authenticated",
                    "app_metadata": {"role": "reader"},
                    "exp": int((now + timedelta(minutes=10)).timestamp()),
                },
                secret,
                algorithm="HS256",
            )
            assert (
                client.post(
                    "/ingestion/run",
                    headers={"Authorization": f"Bearer {reader_token}"},
                ).status_code
                == 403
            )

            # Editor role allowed (mocking DB connection + run_ingestion)
            from contextlib import nullcontext
            import app.api.routes.ingestion as ingestion_route

            monkeypatch.setattr(ingestion_route, "get_db_connection", lambda _s: nullcontext(object()))
            monkeypatch.setattr(
                ingestion_route,
                "run_ingestion",
                lambda _conn: IngestionReport(
                    sources_synced=10,
                    sources_processed=10,
                    items_fetched=20,
                    items_inserted=15,
                    duplicates_skipped=5,
                    errors=[],
                ),
            )
            editor_token = jwt.encode(
                {
                    "sub": "editor-1",
                    "aud": "authenticated",
                    "role": "authenticated",
                    "app_metadata": {"role": "editor"},
                    "exp": int((now + timedelta(minutes=10)).timestamp()),
                },
                secret,
                algorithm="HS256",
            )
            ok_resp = client.post(
                "/ingestion/run",
                headers={"Authorization": f"Bearer {editor_token}"},
            )
            assert ok_resp.status_code == 200
            assert ok_resp.json()["items_inserted"] == 15
    finally:
        app.dependency_overrides.clear()
