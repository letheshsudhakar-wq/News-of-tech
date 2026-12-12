from dataclasses import dataclass, field
import json
import httpx
import psycopg

from app.ingestion.feed_parser import NormalizedFeedItem, parse_feed_xml
from app.ingestion.normalize import UnsafeUrlError, canonicalize_url
from app.ingestion.registry import PERMITTED_SOURCES, PermittedSourceSpec

BOT_USER_AGENT = "NewsOfTechBot/0.1 (+https://github.com/letheshsudhakar-wq/News-of-tech)"
MAX_FEED_BYTES = 2 * 1024 * 1024


@dataclass
class SourceRecord:
    """Permitted source row stored in PostgreSQL."""

    id: str
    name: str
    domain: str
    feed_url: str
    source_type: str
    quality_score: float
    is_active: bool


@dataclass
class IngestionReport:
    """Summary of one ingestion execution across permitted sources."""

    sources_synced: int = 0
    sources_processed: int = 0
    items_fetched: int = 0
    items_inserted: int = 0
    duplicates_skipped: int = 0
    errors: list[str] = field(default_factory=list)


def sync_permitted_sources(
    conn: psycopg.Connection,
    sources: tuple[PermittedSourceSpec, ...] = PERMITTED_SOURCES,
) -> list[SourceRecord]:
    """Upsert approved sources into public.sources and deactivate removed ones."""
    synced: list[SourceRecord] = []
    canonical_urls: list[str] = []
    with conn.transaction():
        with conn.cursor() as cur:
            for src in sources:
                canonical_feed = canonicalize_url(src.feed_url)
                canonical_urls.append(canonical_feed)
                cur.execute(
                    """
                    INSERT INTO public.sources (
                      name, domain, feed_url, source_type, license_terms, quality_score, is_active
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, TRUE)
                    ON CONFLICT (feed_url) DO UPDATE SET
                      name = EXCLUDED.name,
                      domain = EXCLUDED.domain,
                      source_type = EXCLUDED.source_type,
                      license_terms = EXCLUDED.license_terms,
                      quality_score = EXCLUDED.quality_score,
                      is_active = TRUE
                    RETURNING id::text, name, domain, feed_url, source_type, quality_score::float, is_active;
                    """,
                    (
                        src.name,
                        src.domain,
                        canonical_feed,
                        src.source_type,
                        src.license_terms,
                        src.quality_score,
                    ),
                )
                row = cur.fetchone()
                if row:
                    synced.append(
                        SourceRecord(
                            id=row[0],
                            name=row[1],
                            domain=row[2],
                            feed_url=row[3],
                            source_type=row[4],
                            quality_score=float(row[5]),
                            is_active=bool(row[6]),
                        )
                    )
            if canonical_urls:
                cur.execute(
                    "UPDATE public.sources SET is_active = FALSE WHERE NOT (feed_url = ANY(%s));",
                    (canonical_urls,),
                )
    return synced


def fetch_feed_xml(feed_url: str, http_client: httpx.Client | None = None) -> bytes:
    """Safely fetch RSS/Atom XML from an approved URL with SSRF and size guards."""
    safe_url = canonicalize_url(feed_url)
    headers = {
        "User-Agent": BOT_USER_AGENT,
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9",
    }

    owns_client = http_client is None
    client = http_client or httpx.Client(timeout=10.0, follow_redirects=True, headers=headers)
    try:
        response = client.get(safe_url, headers=headers)
        response.raise_for_status()
        # Re-validate final URL after redirects to block SSRF or Instagram redirects
        canonicalize_url(str(response.url))
        content = response.content
        if len(content) > MAX_FEED_BYTES:
            raise ValueError(f"Feed payload exceeded {MAX_FEED_BYTES} bytes limit.")
        return content
    finally:
        if owns_client:
            client.close()


def deduplicate_batch(items: list[NormalizedFeedItem]) -> tuple[list[NormalizedFeedItem], int]:
    """Remove duplicate items within a fetched batch by url_hash and content_hash."""
    seen_url_hashes: set[str] = set()
    seen_content_hashes: set[str] = set()
    unique: list[NormalizedFeedItem] = []
    skipped = 0

    for item in items:
        if item.url_hash in seen_url_hashes or item.content_hash in seen_content_hashes:
            skipped += 1
            continue
        seen_url_hashes.add(item.url_hash)
        seen_content_hashes.add(item.content_hash)
        unique.append(item)

    return unique, skipped


def persist_normalized_items(
    conn: psycopg.Connection,
    source_id: str,
    items: list[NormalizedFeedItem],
) -> tuple[int, int]:
    """Insert unique normalized items into public.raw_items, skipping existing duplicates."""
    unique_items, batch_dupes = deduplicate_batch(items)
    if not unique_items:
        return 0, batch_dupes

    url_hashes = [item.url_hash for item in unique_items]
    content_hashes = [item.content_hash for item in unique_items]
    inserted = 0
    db_dupes = 0

    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT url_hash, content_hash
                FROM public.raw_items
                WHERE url_hash = ANY(%s) OR content_hash = ANY(%s);
                """,
                (url_hashes, content_hashes),
            )
            existing_urls: set[str] = set()
            existing_contents: set[str] = set()
            for u_hash, c_hash in cur.fetchall():
                existing_urls.add(u_hash)
                existing_contents.add(c_hash)

            for item in unique_items:
                if item.url_hash in existing_urls or item.content_hash in existing_contents:
                    db_dupes += 1
                    continue

                cur.execute(
                    """
                    INSERT INTO public.raw_items (
                      source_id, canonical_url, url_hash, content_hash,
                      title, publisher, author, published_at,
                      permitted_excerpt, language, raw_metadata
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    ON CONFLICT (url_hash) DO NOTHING
                    RETURNING id;
                    """,
                    (
                        source_id,
                        item.canonical_url,
                        item.url_hash,
                        item.content_hash,
                        item.title,
                        item.publisher,
                        item.author,
                        item.published_at,
                        item.permitted_excerpt,
                        item.language,
                        json.dumps(
                            {
                                "feed_format": item.feed_format,
                                "original_url": item.original_url,
                            }
                        ),
                    ),
                )
                if cur.fetchone() is not None:
                    inserted += 1
                    existing_urls.add(item.url_hash)
                    existing_contents.add(item.content_hash)
                else:
                    db_dupes += 1

            cur.execute(
                "UPDATE public.sources SET last_fetched_at = NOW() WHERE id = %s;",
                (source_id,),
            )

    return inserted, batch_dupes + db_dupes


def run_ingestion(
    conn: psycopg.Connection,
    *,
    http_client: httpx.Client | None = None,
    max_items_per_source: int = 20,
    sync_registry: bool = True,
) -> IngestionReport:
    """Sync permitted sources, fetch feeds, normalize/deduplicate, and persist raw items."""
    report = IngestionReport()

    if sync_registry:
        synced = sync_permitted_sources(conn)
        report.sources_synced = len(synced)

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text, name, domain, feed_url, source_type, quality_score::float, is_active
            FROM public.sources
            WHERE is_active = TRUE
            ORDER BY name;
            """
        )
        active_sources = [
            SourceRecord(
                id=r[0],
                name=r[1],
                domain=r[2],
                feed_url=r[3],
                source_type=r[4],
                quality_score=float(r[5]),
                is_active=bool(r[6]),
            )
            for r in cur.fetchall()
        ]

    for source in active_sources:
        try:
            xml_bytes = fetch_feed_xml(source.feed_url, http_client=http_client)
            items = parse_feed_xml(
                xml_bytes,
                publisher=source.name,
                max_items=max_items_per_source,
            )
            report.items_fetched += len(items)
            inserted, skipped = persist_normalized_items(conn, source.id, items)
            report.items_inserted += inserted
            report.duplicates_skipped += skipped
            report.sources_processed += 1
        except (UnsafeUrlError, httpx.HTTPError, ValueError, Exception) as exc:
            report.errors.append(f"{source.name}: {type(exc).__name__}: {exc}")

    return report
