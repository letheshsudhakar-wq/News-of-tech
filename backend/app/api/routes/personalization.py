from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from app.ai.llm_adapter import get_llm_adapter
from app.core.auth import AuthenticatedUser, get_current_user, get_optional_user
from app.core.cache import TTLCache
from app.core.config import Settings, get_settings
from app.core.observability import get_metrics_registry
from app.core.rate_limit import rate_limit
from app.db.personalization_repo import (
    InvalidInteractionError,
    SavedEditionNotFoundError,
    create_saved_edition,
    delete_saved_edition,
    fetch_feed_candidates,
    get_or_create_preferences,
    list_saved_editions,
    load_user_behavior_profile,
    record_interaction,
    reset_user_history,
    update_preferences,
)
from app.db.session import DatabaseNotConfiguredError, get_db_connection
from app.personalization.prompt_interpreter import interpret_prompt
from app.personalization.ranking import (
    BASELINE_RANKING_WEIGHTS,
    UserBehaviorProfile,
    rank_feed_candidates,
)
from app.schemas.contracts import (
    FeedInterpretRequest,
    FeedInterpretResponse,
    FeedResponse,
    HistoryResetResponse,
    InteractionEventRequest,
    InteractionEventResponse,
    PreferredFeedDepth,
    PromptFilterSchema,
    SavedEditionCreateRequest,
    SavedEditionResponse,
    TimeWindow,
    UserPreferenceResponse,
    UserPreferenceUpdateRequest,
)

router = APIRouter(tags=["personalization"])

_INTERPRET_TTL_CACHE: TTLCache[FeedInterpretResponse] = TTLCache(ttl_seconds=120.0)


def clear_interpret_cache() -> None:
    """Clear cached prompt interpretation responses."""
    _INTERPRET_TTL_CACHE.clear()


@router.post("/feed/interpret", response_model=FeedInterpretResponse)
def interpret_feed_prompt(
    body: FeedInterpretRequest,
    _rate: None = Depends(rate_limit("interpret", settings_limit_attr="rate_limit_interpret_per_min")),
    user: AuthenticatedUser | None = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
) -> FeedInterpretResponse:
    """Interpret natural-language feed prompt into structured filters and ranked stories."""
    metrics = get_metrics_registry()
    metrics.increment_counter("interpret_calls")
    cache_key = f"{user.id if user else 'anon'}:{body.limit}:{body.prompt.strip().lower()}"
    cached = _INTERPRET_TTL_CACHE.get(cache_key)
    if cached is not None:
        metrics.increment_counter("interpret_cache_hits")
        return cached

    adapter = get_llm_adapter(settings, allow_fallback=True)
    filters, used_llm = interpret_prompt(body.prompt, adapter=adapter)

    try:
        with get_db_connection(settings) as conn:
            candidates = fetch_feed_candidates(conn, limit=120)
            profile: UserBehaviorProfile | None = (
                load_user_behavior_profile(conn, user.id) if user else None
            )
    except DatabaseNotConfiguredError:
        return FeedInterpretResponse(
            prompt=body.prompt,
            filters=filters,
            used_llm=used_llm,
            total=0,
            items=[],
        )

    ranked = rank_feed_candidates(
        candidates,
        filters=filters,
        profile=profile,
        limit=body.limit,
    )
    response = FeedInterpretResponse(
        prompt=body.prompt,
        filters=filters,
        used_llm=used_llm,
        total=len(ranked),
        items=ranked,
    )
    _INTERPRET_TTL_CACHE.set(cache_key, response)
    return response


@router.get("/feed", response_model=FeedResponse)
def get_personalized_feed(
    topics: list[str] = Query(default=[]),
    excluded_topics: list[str] = Query(default=[]),
    regions: list[str] = Query(default=[]),
    companies: list[str] = Query(default=[]),
    time_window: TimeWindow = Query(default="7d"),
    preferred_depth: PreferredFeedDepth = Query(default="balanced"),
    limit: int = Query(default=20, ge=1, le=50),
    user: AuthenticatedUser | None = Depends(get_optional_user),
    settings: Settings = Depends(get_settings),
) -> FeedResponse:
    """Retrieve personalized My Feed (when authenticated & opted-in) or editorial default."""
    filters = PromptFilterSchema(
        topics=topics,
        excluded_topics=excluded_topics,
        regions=regions,
        companies=companies,
        time_window=time_window,
        preferred_depth=preferred_depth,
    )

    try:
        with get_db_connection(settings) as conn:
            candidates = fetch_feed_candidates(conn, limit=120)
            profile = load_user_behavior_profile(conn, user.id) if user else None
    except DatabaseNotConfiguredError:
        return FeedResponse(
            is_personalized=False,
            personalization_enabled=True,
            applied_filters=filters,
            applied_weights=BASELINE_RANKING_WEIGHTS,
            total=0,
            items=[],
        )

    personalization_enabled = profile.personalization_enabled if profile is not None else True
    is_personalized = user is not None and personalization_enabled
    ranked = rank_feed_candidates(
        candidates,
        filters=filters,
        profile=profile,
        limit=limit,
    )
    return FeedResponse(
        is_personalized=is_personalized,
        personalization_enabled=personalization_enabled,
        applied_filters=filters,
        applied_weights=BASELINE_RANKING_WEIGHTS,
        total=len(ranked),
        items=ranked,
    )


@router.post("/events", response_model=InteractionEventResponse)
def track_event(
    body: InteractionEventRequest,
    _rate: None = Depends(rate_limit("events", max_requests=120)),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> InteractionEventResponse:
    """Record explicit reader feedback or completion signals (authenticated)."""
    try:
        with get_db_connection(settings) as conn:
            recorded, normalized, interaction_id = record_interaction(
                conn,
                user_id=user.id,
                email=user.email,
                story_id=body.story_id,
                target_id=body.target_id,
                event_type=body.event_type,
                reading_depth=body.reading_depth,
            )
            if recorded:
                get_metrics_registry().increment_counter("events_recorded")
    except InvalidInteractionError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return InteractionEventResponse(
        recorded=recorded,
        normalized_event=normalized,
        interaction_id=interaction_id,
    )


@router.get("/saved", response_model=list[SavedEditionResponse])
def get_saved_editions(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> list[SavedEditionResponse]:
    """List saved editions for the authenticated user."""
    try:
        with get_db_connection(settings) as conn:
            return list_saved_editions(conn, user_id=user.id)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.post("/saved", response_model=SavedEditionResponse)
def save_edition(
    body: SavedEditionCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> SavedEditionResponse:
    """Save a custom prompt edition or story list (authenticated)."""
    try:
        with get_db_connection(settings) as conn:
            return create_saved_edition(
                conn,
                user_id=user.id,
                email=user.email,
                payload=body,
            )
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.delete("/saved/{saved_id}")
def remove_saved_edition(
    saved_id: str = Path(min_length=1, max_length=120),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> dict[str, bool]:
    """Delete a saved edition owned by the authenticated user."""
    try:
        with get_db_connection(settings) as conn:
            delete_saved_edition(conn, user_id=user.id, saved_id=saved_id)
    except SavedEditionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    return {"deleted": True}


@router.get("/preferences", response_model=UserPreferenceResponse)
def read_preferences(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> UserPreferenceResponse:
    """Fetch user personalization settings."""
    try:
        with get_db_connection(settings) as conn:
            return get_or_create_preferences(conn, user_id=user.id, email=user.email)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.put("/preferences", response_model=UserPreferenceResponse)
def patch_preferences(
    body: UserPreferenceUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> UserPreferenceResponse:
    """Update preferred/muted topics, reading depth, or personalization opt-out."""
    try:
        with get_db_connection(settings) as conn:
            return update_preferences(
                conn,
                user_id=user.id,
                email=user.email,
                patch=body,
            )
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.delete("/preferences/history", response_model=HistoryResetResponse)
def delete_preference_history(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> HistoryResetResponse:
    """Delete recorded user interaction history and reset topic preferences."""
    try:
        with get_db_connection(settings) as conn:
            return reset_user_history(conn, user_id=user.id, email=user.email)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
