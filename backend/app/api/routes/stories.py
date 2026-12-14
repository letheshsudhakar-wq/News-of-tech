from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from app.core.cache import TTLCache
from app.core.config import Settings, get_settings
from app.core.observability import get_metrics_registry
from app.core.rate_limit import rate_limit
from app.db.session import DatabaseNotConfiguredError, get_db_connection
from app.db.stories_repo import (
    TOPIC_SUBTITLES,
    StoryNotFoundError,
    fetch_edition,
    fetch_story_detail,
    search_stories,
)
from app.schemas.contracts import (
    EditionResponse,
    SearchResponse,
    StoryDetailResponse,
    TopicCategory,
)

router = APIRouter(tags=["stories"])

_LAST_VERIFIED_EDITIONS: dict[str, EditionResponse] = {}
_EDITION_TTL_CACHE: TTLCache[EditionResponse] = TTLCache(ttl_seconds=60.0)


def _empty_fallback_edition() -> EditionResponse:
    now = datetime.now(timezone.utc)
    return EditionResponse(
        edition_date=now.strftime("%Y-%m-%d"),
        edition_title="The Global Technology Daily",
        location_label="Global Edition",
        is_fallback=True,
        generated_at=now,
        lead_story=None,
        editors_picks=[],
        visual_briefs=[],
        in_depth=[],
        trending=[],
        topics=[
            TopicCategory(
                slug=name.lower().replace("&", "").replace("  ", " ").strip().replace(" ", "-"),
                name=name,
                subtitle=subtitle,
                story_count=0,
            )
            for name, subtitle in TOPIC_SUBTITLES.items()
        ],
    )


def clear_edition_cache() -> None:
    """Clear in-memory TTL and fallback edition caches."""
    _LAST_VERIFIED_EDITIONS.clear()
    _EDITION_TTL_CACHE.clear()


@router.get("/edition", response_model=EditionResponse)
def get_edition(
    topic: str | None = Query(default=None, max_length=60),
    settings: Settings = Depends(get_settings),
) -> EditionResponse:
    """Retrieve the current curated daily edition of published stories."""
    metrics = get_metrics_registry()
    metrics.increment_counter("edition_calls")
    cache_key = topic.strip().lower() if topic and topic.strip() else "__all__"
    fresh_cached = _EDITION_TTL_CACHE.get(cache_key)
    if fresh_cached is not None:
        metrics.increment_counter("edition_cache_hits")
        return fresh_cached

    try:
        with get_db_connection(settings) as conn:
            edition = fetch_edition(conn, topic=topic)
            if edition.lead_story is not None:
                _LAST_VERIFIED_EDITIONS[cache_key] = edition
            _EDITION_TTL_CACHE.set(cache_key, edition)
            return edition
    except DatabaseNotConfiguredError:
        cached = _LAST_VERIFIED_EDITIONS.get(cache_key)
        if cached is not None:
            return cached.model_copy(update={"is_fallback": True})
        return _empty_fallback_edition()
    except Exception:
        cached = _LAST_VERIFIED_EDITIONS.get(cache_key)
        if cached is not None:
            return cached.model_copy(update={"is_fallback": True})
        return _empty_fallback_edition()


@router.get("/stories/{story_id}", response_model=StoryDetailResponse)
def get_story_detail(
    story_id: str = Path(min_length=1, max_length=120),
    settings: Settings = Depends(get_settings),
) -> StoryDetailResponse:
    """Retrieve full Quick Read & Deep Read details for a published story."""
    try:
        with get_db_connection(settings) as conn:
            return fetch_story_detail(conn, story_id)
    except StoryNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Story not found",
        ) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get("/search", response_model=SearchResponse)
def search(
    q: str = Query(default="", max_length=200),
    topic: str | None = Query(default=None, max_length=60),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    _rate: None = Depends(rate_limit("search", settings_limit_attr="rate_limit_search_per_min")),
    settings: Settings = Depends(get_settings),
) -> SearchResponse:
    """Search published stories by keyword, topic, or company."""
    try:
        with get_db_connection(settings) as conn:
            return search_stories(conn, q=q, topic=topic, limit=limit, offset=offset)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
