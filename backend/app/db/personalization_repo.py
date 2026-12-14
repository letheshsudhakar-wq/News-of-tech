from datetime import datetime, timedelta, timezone
import json
import uuid
import psycopg

from app.db.stories_repo import _STORY_SUMMARY_SELECT, _row_to_story_summary
from app.personalization.ranking import (
    EVENT_TYPE_ALIASES,
    INTERACTION_WEIGHTS,
    RankingCandidate,
    UserBehaviorProfile,
)
from app.schemas.contracts import (
    HistoryResetResponse,
    PromptFilterSchema,
    SavedEditionCreateRequest,
    SavedEditionResponse,
    UserPreferenceResponse,
    UserPreferenceUpdateRequest,
)


class InvalidInteractionError(ValueError):
    """Raised when an interaction event is unsupported or missing required target."""


class SavedEditionNotFoundError(LookupError):
    """Raised when a saved edition does not exist for the user."""


def ensure_user_exists(conn: psycopg.Connection, user_id: str, email: str | None) -> None:
    """Idempotently ensure a public.users record exists for an authenticated Supabase user."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO public.users (id, email)
            VALUES (%s::uuid, %s)
            ON CONFLICT (id) DO NOTHING;
            """,
            (user_id, email),
        )


def fetch_feed_candidates(conn: psycopg.Connection, *, limit: int = 100) -> list[RankingCandidate]:
    """Load published stories with source quality scores for personalized ranking."""
    query = (
        _STORY_SUMMARY_SELECT.replace(
            "cit_stats.primary_url",
            "cit_stats.primary_url, COALESCE(qual.avg_quality, 0.75) AS source_quality",
        ).replace(
            "WHERE cl.story_id = s.id\n) cit_stats ON TRUE",
            """WHERE cl.story_id = s.id
) cit_stats ON TRUE
LEFT JOIN LATERAL (
  SELECT AVG(src.quality_score)::float AS avg_quality
  FROM public.claims cl
  JOIN public.claim_citations cc ON cc.claim_id = cl.id
  JOIN public.citations cit ON cit.id = cc.citation_id
  JOIN public.sources src ON src.id = cit.source_id
  WHERE cl.story_id = s.id
) qual ON TRUE""",
        )
        + " WHERE s.status = 'published' ORDER BY s.published_at DESC NULLS LAST LIMIT %s;"
    )

    with conn.cursor() as cur:
        cur.execute(query, (limit,))
        rows = cur.fetchall()

    candidates: list[RankingCandidate] = []
    for row in rows:
        story = _row_to_story_summary(row[:28])
        quality = float(row[28]) if len(row) > 28 and row[28] is not None else 0.75
        candidates.append(RankingCandidate(story=story, source_quality=quality))
    return candidates


def load_user_behavior_profile(conn: psycopg.Connection, user_id: str) -> UserBehaviorProfile:
    """Load user topic preferences, muted topics, opt-out flag, and interaction affinity."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT preferred_topics, muted_topics, personalization_enabled
            FROM public.preferences
            WHERE user_id = %s::uuid;
            """,
            (user_id,),
        )
        pref_row = cur.fetchone()
        preferred = {str(t).lower() for t in (pref_row[0] or [])} if pref_row else set()
        muted = {str(t).lower() for t in (pref_row[1] or [])} if pref_row else set()
        enabled = bool(pref_row[2]) if pref_row else True

        cutoff = datetime.now(timezone.utc) - timedelta(days=90)
        cur.execute(
            """
            SELECT i.event_type, i.story_id::text, s.primary_topic, s.topic_tags
            FROM public.interactions i
            JOIN public.stories s ON s.id = i.story_id
            WHERE i.user_id = %s::uuid
              AND i.created_at >= %s
            ORDER BY i.created_at DESC
            LIMIT 500;
            """,
            (user_id, cutoff),
        )
        hidden_ids: set[str] = set()
        topic_scores: dict[str, float] = {}
        for ev_type, story_id, primary_topic, topic_tags in cur.fetchall():
            if ev_type == "hide":
                hidden_ids.add(str(story_id))
            weight = INTERACTION_WEIGHTS.get(str(ev_type), 0.0)
            if weight == 0.0:
                continue
            for topic in {str(primary_topic).lower(), *(str(t).lower() for t in (topic_tags or []))}:
                topic_scores[topic] = topic_scores.get(topic, 0.0) + weight

    return UserBehaviorProfile(
        preferred_topics=preferred,
        muted_topics=muted,
        hidden_story_ids=hidden_ids,
        topic_scores=topic_scores,
        personalization_enabled=enabled,
    )


def record_interaction(
    conn: psycopg.Connection,
    *,
    user_id: str,
    email: str | None,
    story_id: str | None,
    target_id: str | None,
    event_type: str,
    reading_depth: str | None = None,
) -> tuple[bool, str, str | None]:
    """Record explicit feedback/completion signals while ignoring passive click noise."""
    raw_event = event_type.strip().lower()
    if raw_event == "article_opened":
        # Blueprint rule: do not treat every click/hover as positive feedback
        return False, "ignored_passive_click", None

    resolved_target = (story_id or target_id or "").strip()

    with conn.transaction():
        ensure_user_exists(conn, user_id, email)
        with conn.cursor() as cur:
            if raw_event == "article_unsaved":
                if not resolved_target:
                    raise InvalidInteractionError("story_id or target_id is required.")
                cur.execute(
                    """
                    DELETE FROM public.interactions
                    WHERE user_id = %s::uuid AND story_id = %s::uuid AND event_type = 'save';
                    """,
                    (user_id, resolved_target),
                )
                return True, "unsaved", None

            if raw_event in {"topic_followed", "topic_unfollowed"}:
                if not resolved_target:
                    raise InvalidInteractionError("target_id topic is required.")
                cur.execute(
                    """
                    INSERT INTO public.preferences (user_id)
                    VALUES (%s::uuid)
                    ON CONFLICT (user_id) DO NOTHING;
                    """,
                    (user_id,),
                )
                if raw_event == "topic_followed":
                    cur.execute(
                        """
                        UPDATE public.preferences
                        SET preferred_topics = (
                          SELECT ARRAY(SELECT DISTINCT unnest(preferred_topics || ARRAY[%s::text]))
                        )
                        WHERE user_id = %s::uuid;
                        """,
                        (resolved_target, user_id),
                    )
                else:
                    cur.execute(
                        """
                        UPDATE public.preferences
                        SET preferred_topics = array_remove(preferred_topics, %s::text)
                        WHERE user_id = %s::uuid;
                        """,
                        (resolved_target, user_id),
                    )
                return True, raw_event, None

            canonical_event = EVENT_TYPE_ALIASES.get(raw_event)
            if canonical_event is None:
                raise InvalidInteractionError(f"Unsupported event_type: {event_type}")

            if not resolved_target:
                raise InvalidInteractionError("story_id is required for story interactions.")

            try:
                uuid.UUID(resolved_target)
            except ValueError as exc:
                raise InvalidInteractionError("story_id must be a valid UUID.") from exc

            cur.execute("SELECT 1 FROM public.stories WHERE id = %s::uuid;", (resolved_target,))
            if cur.fetchone() is None:
                raise InvalidInteractionError(f"Story '{resolved_target}' not found.")

            cur.execute(
                """
                INSERT INTO public.interactions (user_id, story_id, event_type, reading_depth)
                VALUES (%s::uuid, %s::uuid, %s, %s)
                RETURNING id::text;
                """,
                (user_id, resolved_target, canonical_event, reading_depth),
            )
            row = cur.fetchone()
            return True, canonical_event, str(row[0]) if row else None


def get_or_create_preferences(
    conn: psycopg.Connection,
    *,
    user_id: str,
    email: str | None,
) -> UserPreferenceResponse:
    """Return user personalization preferences, initializing defaults if absent."""
    with conn.transaction():
        ensure_user_exists(conn, user_id, email)
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.preferences (user_id)
                VALUES (%s::uuid)
                ON CONFLICT (user_id) DO NOTHING;
                """,
                (user_id,),
            )
            cur.execute(
                """
                SELECT user_id::text, preferred_topics, muted_topics,
                       preferred_depth, personalization_enabled, updated_at
                FROM public.preferences
                WHERE user_id = %s::uuid;
                """,
                (user_id,),
            )
            r = cur.fetchone()
            assert r is not None
            return UserPreferenceResponse(
                user_id=str(r[0]),
                preferred_topics=list(r[1] or []),
                muted_topics=list(r[2] or []),
                preferred_depth=r[3],
                personalization_enabled=bool(r[4]),
                updated_at=r[5],
            )


def update_preferences(
    conn: psycopg.Connection,
    *,
    user_id: str,
    email: str | None,
    patch: UserPreferenceUpdateRequest,
) -> UserPreferenceResponse:
    """Update topic preferences, reading depth, or personalization opt-out."""
    current = get_or_create_preferences(conn, user_id=user_id, email=email)
    new_preferred = patch.preferred_topics if patch.preferred_topics is not None else current.preferred_topics
    new_muted = patch.muted_topics if patch.muted_topics is not None else current.muted_topics
    new_depth = patch.preferred_depth if patch.preferred_depth is not None else current.preferred_depth
    new_enabled = (
        patch.personalization_enabled
        if patch.personalization_enabled is not None
        else current.personalization_enabled
    )

    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE public.preferences
                SET preferred_topics = %s,
                    muted_topics = %s,
                    preferred_depth = %s,
                    personalization_enabled = %s
                WHERE user_id = %s::uuid
                RETURNING user_id::text, preferred_topics, muted_topics,
                          preferred_depth, personalization_enabled, updated_at;
                """,
                (new_preferred, new_muted, new_depth, new_enabled, user_id),
            )
            r = cur.fetchone()
            assert r is not None
            return UserPreferenceResponse(
                user_id=str(r[0]),
                preferred_topics=list(r[1] or []),
                muted_topics=list(r[2] or []),
                preferred_depth=r[3],
                personalization_enabled=bool(r[4]),
                updated_at=r[5],
            )


def reset_user_history(
    conn: psycopg.Connection,
    *,
    user_id: str,
    email: str | None,
) -> HistoryResetResponse:
    """Delete all recorded interaction history and clear learned/explicit topic lists."""
    with conn.transaction():
        ensure_user_exists(conn, user_id, email)
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM public.interactions WHERE user_id = %s::uuid;",
                (user_id,),
            )
            deleted = cur.rowcount or 0
            cur.execute(
                """
                INSERT INTO public.preferences (user_id, preferred_topics, muted_topics)
                VALUES (%s::uuid, '{}', '{}')
                ON CONFLICT (user_id) DO UPDATE SET
                  preferred_topics = '{}',
                  muted_topics = '{}';
                """,
                (user_id,),
            )
    return HistoryResetResponse(interactions_deleted=deleted, preferences_reset=True)


def list_saved_editions(conn: psycopg.Connection, *, user_id: str) -> list[SavedEditionResponse]:
    """List saved editions for an authenticated user."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text, name, prompt_text, parsed_filters, story_ids, created_at, updated_at
            FROM public.saved_editions
            WHERE user_id = %s::uuid
            ORDER BY created_at DESC;
            """,
            (user_id,),
        )
        results: list[SavedEditionResponse] = []
        for r in cur.fetchall():
            parsed = PromptFilterSchema.model_validate(r[3]) if r[3] else None
            results.append(
                SavedEditionResponse(
                    id=str(r[0]),
                    name=str(r[1]),
                    prompt_text=r[2],
                    parsed_filters=parsed,
                    story_ids=list(r[4] or []),
                    created_at=r[5],
                    updated_at=r[6],
                )
            )
        return results


def create_saved_edition(
    conn: psycopg.Connection,
    *,
    user_id: str,
    email: str | None,
    payload: SavedEditionCreateRequest,
) -> SavedEditionResponse:
    """Persist a named saved edition or saved-stories collection."""
    filters_json = json.dumps(payload.parsed_filters.model_dump()) if payload.parsed_filters else "{}"
    with conn.transaction():
        ensure_user_exists(conn, user_id, email)
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.saved_editions (
                  user_id, name, prompt_text, parsed_filters, story_ids
                )
                VALUES (%s::uuid, %s, %s, %s::jsonb, %s)
                RETURNING id::text, name, prompt_text, parsed_filters, story_ids, created_at, updated_at;
                """,
                (
                    user_id,
                    payload.name.strip(),
                    payload.prompt_text,
                    filters_json,
                    payload.story_ids,
                ),
            )
            r = cur.fetchone()
            assert r is not None
            parsed = PromptFilterSchema.model_validate(r[3]) if r[3] else None
            return SavedEditionResponse(
                id=str(r[0]),
                name=str(r[1]),
                prompt_text=r[2],
                parsed_filters=parsed,
                story_ids=list(r[4] or []),
                created_at=r[5],
                updated_at=r[6],
            )


def delete_saved_edition(
    conn: psycopg.Connection,
    *,
    user_id: str,
    saved_id: str,
) -> None:
    """Delete a saved edition owned by the authenticated user."""
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM public.saved_editions
                WHERE id = %s::uuid AND user_id = %s::uuid
                RETURNING id;
                """,
                (saved_id, user_id),
            )
            if cur.fetchone() is None:
                raise SavedEditionNotFoundError(f"Saved edition '{saved_id}' not found.")
