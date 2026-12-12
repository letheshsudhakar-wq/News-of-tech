from dataclasses import dataclass
from datetime import datetime
from xml.etree.ElementTree import Element
from defusedxml import ElementTree as DefusedET

from app.ingestion.normalize import (
    UnsafeUrlError,
    canonicalize_url,
    compute_content_hash,
    compute_url_hash,
    parse_feed_datetime,
    sanitize_text,
)

ATOM_NS = "{http://www.w3.org/2005/Atom}"
DC_NS = "{http://purl.org/dc/elements/1.1/}"
CONTENT_NS = "{http://purl.org/rss/1.0/modules/content/}"


@dataclass(frozen=True)
class NormalizedFeedItem:
    """Normalized, sanitized, and deduplication-keyed feed item."""

    canonical_url: str
    original_url: str
    url_hash: str
    content_hash: str
    title: str
    publisher: str
    author: str | None
    published_at: datetime
    permitted_excerpt: str
    language: str
    feed_format: str


def _first_text(parent: Element, tags: tuple[str, ...]) -> str | None:
    for tag in tags:
        child = parent.find(tag)
        if child is not None and child.text and child.text.strip():
            return child.text.strip()
    return None


def _extract_atom_link(entry: Element) -> str | None:
    fallback_href: str | None = None
    for link in entry.findall(f"{ATOM_NS}link") + entry.findall("link"):
        href = (link.attrib.get("href") or "").strip()
        if not href:
            continue
        rel = (link.attrib.get("rel") or "alternate").strip().lower()
        if rel == "alternate":
            return href
        if fallback_href is None:
            fallback_href = href
    return fallback_href


def _build_item(
    *,
    raw_url: str | None,
    raw_title: str | None,
    publisher: str,
    raw_author: str | None,
    raw_published: str | None,
    raw_summary: str | None,
    language: str,
    feed_format: str,
) -> NormalizedFeedItem | None:
    if not raw_url or not raw_title:
        return None

    try:
        canonical = canonicalize_url(raw_url)
    except UnsafeUrlError:
        return None

    title = sanitize_text(raw_title, max_length=240)
    if not title:
        return None

    excerpt = sanitize_text(raw_summary, max_length=500)
    author = sanitize_text(raw_author, max_length=120) or None
    published_at = parse_feed_datetime(raw_published)

    return NormalizedFeedItem(
        canonical_url=canonical,
        original_url=raw_url.strip(),
        url_hash=compute_url_hash(canonical),
        content_hash=compute_content_hash(title, publisher, excerpt),
        title=title,
        publisher=publisher,
        author=author,
        published_at=published_at,
        permitted_excerpt=excerpt,
        language=language,
        feed_format=feed_format,
    )


def parse_feed_xml(
    xml_bytes: bytes,
    *,
    publisher: str,
    default_language: str = "en",
    max_items: int = 25,
) -> list[NormalizedFeedItem]:
    """Safely parse RSS 2.0 or Atom XML bytes into normalized items."""
    root = DefusedET.fromstring(xml_bytes)
    items: list[NormalizedFeedItem] = []

    # Atom (<feed>)
    if root.tag == f"{ATOM_NS}feed" or root.tag == "feed":
        lang = root.attrib.get("{http://www.w3.org/XML/1998/namespace}lang", default_language)
        entries = root.findall(f"{ATOM_NS}entry") or root.findall("entry")
        for entry in entries[:max_items]:
            raw_title = _first_text(entry, (f"{ATOM_NS}title", "title"))
            raw_url = _extract_atom_link(entry)
            raw_published = _first_text(
                entry,
                (f"{ATOM_NS}published", f"{ATOM_NS}updated", "published", "updated"),
            )
            raw_summary = _first_text(
                entry,
                (f"{ATOM_NS}summary", f"{ATOM_NS}content", "summary", "content"),
            )
            raw_author = _first_text(
                entry,
                (f"{ATOM_NS}author/{ATOM_NS}name", "author/name", f"{DC_NS}creator"),
            )
            normalized = _build_item(
                raw_url=raw_url,
                raw_title=raw_title,
                publisher=publisher,
                raw_author=raw_author,
                raw_published=raw_published,
                raw_summary=raw_summary,
                language=lang[:8] or default_language,
                feed_format="atom",
            )
            if normalized is not None:
                items.append(normalized)
        return items

    # RSS 2.0 (<rss><channel><item>)
    channel = root.find("channel")
    if channel is None:
        return items

    lang = _first_text(channel, ("language",)) or default_language
    for entry in channel.findall("item")[:max_items]:
        raw_title = _first_text(entry, ("title",))
        raw_url = _first_text(entry, ("link", "guid"))
        raw_published = _first_text(entry, ("pubDate", f"{DC_NS}date"))
        raw_summary = _first_text(entry, ("description", f"{CONTENT_NS}encoded"))
        raw_author = _first_text(entry, (f"{DC_NS}creator", "author"))
        normalized = _build_item(
            raw_url=raw_url,
            raw_title=raw_title,
            publisher=publisher,
            raw_author=raw_author,
            raw_published=raw_published,
            raw_summary=raw_summary,
            language=lang.split("-")[0][:8] or default_language,
            feed_format="rss",
        )
        if normalized is not None:
            items.append(normalized)

    return items
