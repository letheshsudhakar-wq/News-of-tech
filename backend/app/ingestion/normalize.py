from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import html
import ipaddress
import re
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

TRACKING_QUERY_PARAMS = frozenset(
    {
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "utm_id",
        "fbclid",
        "gclid",
        "dclid",
        "msclkid",
        "mc_cid",
        "mc_eid",
        "igshid",
        "ref",
        "ref_src",
        "source",
    }
)

BLOCKED_DOMAINS = ("instagram.com", "cdninstagram.com")

_SCRIPT_STYLE_RE = re.compile(r"<(script|style)\b[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_WHITESPACE_RE = re.compile(r"\s+")


class UnsafeUrlError(ValueError):
    """Raised when a URL uses an unsafe scheme, forbidden domain, or private host."""


def _is_disallowed_host(hostname: str) -> bool:
    host = hostname.strip().lower().rstrip(".")
    if not host or host in {"localhost", "localhost.localdomain"} or host.endswith(".local"):
        return True

    if any(host == blocked or host.endswith(f".{blocked}") for blocked in BLOCKED_DOMAINS):
        return True

    try:
        ip = ipaddress.ip_address(host)
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        )
    except ValueError:
        return False


def canonicalize_url(raw_url: str) -> str:
    """Validate and canonicalize an HTTP(S) URL by removing fragments and tracking params."""
    if not raw_url or not isinstance(raw_url, str):
        raise UnsafeUrlError("URL must be a non-empty string.")

    parsed = urlparse(raw_url.strip())
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https"}:
        raise UnsafeUrlError(f"Disallowed URL scheme: {scheme or 'missing'}")

    if not parsed.hostname:
        raise UnsafeUrlError("URL is missing a hostname.")

    if _is_disallowed_host(parsed.hostname):
        raise UnsafeUrlError(f"Disallowed host: {parsed.hostname}")

    hostname = parsed.hostname.lower()
    port = parsed.port
    if (scheme == "http" and port == 80) or (scheme == "https" and port == 443):
        port = None

    netloc = f"{hostname}:{port}" if port else hostname
    path = re.sub(r"/{2,}", "/", parsed.path or "/")
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")

    filtered_params = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_QUERY_PARAMS and not k.lower().startswith("utm_")
    ]
    filtered_params.sort(key=lambda pair: (pair[0], pair[1]))
    query = urlencode(filtered_params, doseq=True)

    return urlunparse((scheme, netloc, path, "", query, ""))


def sanitize_text(raw_text: str | None, max_length: int = 500) -> str:
    """Strip HTML/scripts from untrusted feed text and truncate cleanly."""
    if not raw_text:
        return ""

    without_scripts = _SCRIPT_STYLE_RE.sub(" ", raw_text)
    without_tags = _HTML_TAG_RE.sub(" ", without_scripts)
    unescaped = html.unescape(without_tags)
    collapsed = _WHITESPACE_RE.sub(" ", unescaped).strip()

    if len(collapsed) <= max_length:
        return collapsed

    cutoff = collapsed[: max_length - 1].rsplit(" ", 1)[0].strip()
    if not cutoff:
        cutoff = collapsed[: max_length - 1].strip()
    return f"{cutoff}…"


def compute_url_hash(canonical_url: str) -> str:
    """Compute SHA-256 hex digest of a canonical URL."""
    return hashlib.sha256(canonical_url.encode("utf-8")).hexdigest()


def compute_content_hash(title: str, publisher: str, excerpt: str) -> str:
    """Compute SHA-256 hex digest over normalized headline, publisher, and excerpt."""
    normalized = " | ".join(
        _WHITESPACE_RE.sub(" ", part.strip().lower())
        for part in (title, publisher, excerpt)
    )
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def parse_feed_datetime(raw_value: str | None, fallback: datetime | None = None) -> datetime:
    """Parse RSS (RFC 2822) or Atom (ISO 8601) timestamp into UTC."""
    if raw_value:
        cleaned = raw_value.strip()
        try:
            iso_candidate = cleaned[:-1] + "+00:00" if cleaned.endswith("Z") else cleaned
            dt = datetime.fromisoformat(iso_candidate)
            return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            pass

        try:
            dt = parsedate_to_datetime(cleaned)
            return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            pass

    return fallback or datetime.now(timezone.utc)
