from datetime import datetime, timezone
from typing import Any
import psycopg

from app.schemas.contracts import (
    Citation,
    Claim,
    Correction,
    EditionResponse,
    EditionSection,
    MediaAsset,
    PrimarySourceRef,
    SearchResponse,
    StoryDetail,
    StoryDetailResponse,
    StorySummary,
    TimelineEvent,
    TopicCategory,
    TrendingItem,
)

TOPIC_SUBTITLES: dict[str, str] = {
    "AI": "Models • Agents • Safety",
    "Startups": "Funding • Products • People",
    "EV & Energy": "Electric • Batteries • Climate",
    "Space": "Launches • Satellites • Exploration",
    "Gadgets": "Phones • Wearables • XR",
    "Cybersecurity": "Threats • Privacy • Defense",
}


class StoryNotFoundError(LookupError):
    """Raised when a requested published story does not exist."""


def _slugify_topic(name: str) -> str:
    return (
        name.lower()
        .replace("&", "")
        .replace("  ", " ")
        .strip()
        .replace(" ", "-")
    )


def _row_to_story_summary(row: tuple[Any, ...]) -> StorySummary:
    (
        story_id,
        slug,
        cluster_id,
        headline,
        summary,
        section,
        topic_tags,
        primary_topic,
        region,
        companies,
        read_time_minutes,
        is_breaking,
        status,
        published_at,
        updated_at,
        media_id,
        media_kind,
        poster_url,
        video_url,
        duration_seconds,
        alt_text,
        caption,
        is_generated,
        provenance,
        license_status,
        source_count,
        primary_publisher,
        primary_url,
    ) = row

    valid_section: EditionSection = (
        section
        if section in {"lead", "editors_pick", "visual_brief", "in_depth", "trending", "general"}
        else "general"
    )

    return StorySummary(
        id=str(story_id),
        slug=slug,
        cluster_id=str(cluster_id),
        headline=headline,
        summary=summary,
        section=valid_section,
        topic_tags=list(topic_tags or []),
        primary_topic=primary_topic,
        region=region,
        companies=list(companies or []),
        read_time_minutes=int(read_time_minutes),
        is_breaking=bool(is_breaking),
        status=status,
        published_at=published_at,
        updated_at=updated_at,
        media=MediaAsset(
            id=str(media_id),
            kind=media_kind,
            poster_url=poster_url,
            video_url=video_url,
            duration_seconds=duration_seconds,
            alt_text=alt_text,
            caption=caption,
            is_generated=bool(is_generated),
            provenance=provenance,
            license_status=license_status,
        ),
        source_count=max(1, int(source_count or 1)),
        primary_source=PrimarySourceRef(
            publisher=primary_publisher or "News of Tech Verified Source",
            url=primary_url or "https://example.org",
        ),
    )


_STORY_SUMMARY_SELECT = """
SELECT
  s.id::text,
  s.slug,
  s.cluster_id::text,
  s.headline,
  s.summary,
  s.section,
  s.topic_tags,
  s.primary_topic,
  s.region,
  s.companies,
  s.read_time_minutes,
  s.is_breaking,
  s.status,
  s.published_at,
  s.updated_at,
  m.id::text,
  m.kind,
  m.poster_url,
  m.video_url,
  m.duration_seconds,
  m.alt_text,
  m.caption,
  m.is_generated,
  m.provenance,
  m.license_status,
  COALESCE(cit_stats.source_count, 1) AS source_count,
  cit_stats.primary_publisher,
  cit_stats.primary_url
FROM public.stories s
JOIN public.media_assets m ON m.id = s.media_asset_id
LEFT JOIN LATERAL (
  SELECT
    COUNT(DISTINCT cit.id)::int AS source_count,
    (ARRAY_AGG(cit.publisher ORDER BY cit.published_at ASC))[1] AS primary_publisher,
    (ARRAY_AGG(cit.url ORDER BY cit.published_at ASC))[1] AS primary_url
  FROM public.claims cl
  JOIN public.claim_citations cc ON cc.claim_id = cl.id
  JOIN public.citations cit ON cit.id = cc.citation_id
  WHERE cl.story_id = s.id
) cit_stats ON TRUE
"""


def fetch_edition(
    conn: psycopg.Connection,
    *,
    topic: str | None = None,
) -> EditionResponse:
    """Build the curated daily edition from published stories in PostgreSQL."""
    params: list[Any] = []
    topic_clause = ""
    if topic and topic.strip():
        clean_topic = topic.strip()
        topic_clause = (
            " AND (LOWER(s.primary_topic) = LOWER(%s)"
            " OR EXISTS (SELECT 1 FROM unnest(s.topic_tags) t WHERE LOWER(t) = LOWER(%s)))"
        )
        params.extend([clean_topic, clean_topic])

    query = (
        _STORY_SUMMARY_SELECT
        + " WHERE s.status = 'published'"
        + topic_clause
        + " ORDER BY s.published_at DESC NULLS LAST, s.created_at DESC LIMIT 40;"
    )

    with conn.cursor() as cur:
        cur.execute(query, params)
        stories = [_row_to_story_summary(row) for row in cur.fetchall()]

        cur.execute(
            """
            SELECT primary_topic, COUNT(*)::int
            FROM public.stories
            WHERE status = 'published'
            GROUP BY primary_topic
            ORDER BY COUNT(*) DESC, primary_topic ASC;
            """
        )
        topic_counts = {str(r[0]): int(r[1]) for r in cur.fetchall()}

    now = datetime.now(timezone.utc)
    lead_story = next((s for s in stories if s.section == "lead"), stories[0] if stories else None)
    editors_picks = [
        s for s in stories if s.section == "editors_pick" and (lead_story is None or s.id != lead_story.id)
    ][:4]
    visual_briefs = [
        s for s in stories if s.section == "visual_brief" and (lead_story is None or s.id != lead_story.id)
    ][:4]
    in_depth = [
        s for s in stories if s.section == "in_depth" and (lead_story is None or s.id != lead_story.id)
    ][:4]

    # Include any general published stories in editors_picks, visual_briefs, or in_depth if sparse
    used_ids = {s.id for s in ([lead_story] if lead_story else []) + editors_picks + visual_briefs + in_depth}
    for s in stories:
        if s.id in used_ids:
            continue
        if len(editors_picks) < 3:
            editors_picks.append(s.model_copy(update={"section": "editors_pick"}))
            used_ids.add(s.id)
        elif len(visual_briefs) < 2:
            visual_briefs.append(s.model_copy(update={"section": "visual_brief"}))
            used_ids.add(s.id)
        elif len(in_depth) < 2:
            in_depth.append(s.model_copy(update={"section": "in_depth"}))
            used_ids.add(s.id)

    trending = [
        TrendingItem(
            rank=idx,
            story_id=s.id,
            headline=s.headline,
            primary_topic=s.primary_topic,
            read_time_minutes=s.read_time_minutes,
        )
        for idx, s in enumerate(stories[:5], start=1)
    ]

    all_topic_names = list(TOPIC_SUBTITLES.keys())
    for name in topic_counts:
        if name not in TOPIC_SUBTITLES:
            all_topic_names.append(name)

    topics = [
        TopicCategory(
            slug=_slugify_topic(name),
            name=name,
            subtitle=TOPIC_SUBTITLES.get(name, "Technology • Analysis"),
            story_count=topic_counts.get(name, 0),
        )
        for name in all_topic_names
    ]

    return EditionResponse(
        edition_date=now.strftime("%Y-%m-%d"),
        edition_title="The Global Technology Daily",
        location_label="Global Edition",
        is_fallback=False,
        generated_at=now,
        lead_story=lead_story,
        editors_picks=editors_picks,
        visual_briefs=visual_briefs,
        in_depth=in_depth,
        trending=trending,
        topics=topics,
    )


def fetch_story_detail(conn: psycopg.Connection, story_id_or_slug: str) -> StoryDetailResponse:
    """Fetch a single published story with claims, citations, corrections, and related stories."""
    detail_query = (
        """
        SELECT
          s.id::text,
          s.slug,
          s.cluster_id::text,
          s.headline,
          s.summary,
          s.section,
          s.topic_tags,
          s.primary_topic,
          s.region,
          s.companies,
          s.read_time_minutes,
          s.is_breaking,
          s.status,
          s.published_at,
          s.updated_at,
          m.id::text,
          m.kind,
          m.poster_url,
          m.video_url,
          m.duration_seconds,
          m.alt_text,
          m.caption,
          m.is_generated,
          m.provenance,
          m.license_status,
          s.key_facts,
          s.why_it_matters,
          s.explanation,
          s.timeline
        FROM public.stories s
        JOIN public.media_assets m ON m.id = s.media_asset_id
        WHERE s.status = 'published'
          AND (s.id::text = %s OR s.slug = %s)
        LIMIT 1;
        """
    )

    with conn.cursor() as cur:
        cur.execute(detail_query, (story_id_or_slug, story_id_or_slug))
        row = cur.fetchone()
        if row is None:
            raise StoryNotFoundError(f"Published story '{story_id_or_slug}' not found.")

        story_uuid = str(row[0])

        cur.execute(
            """
            SELECT
              cl.id::text,
              cl.statement,
              cl.verification_status,
              cl.is_analysis,
              COALESCE(ARRAY_AGG(cc.citation_id::text) FILTER (WHERE cc.citation_id IS NOT NULL), '{}')
            FROM public.claims cl
            LEFT JOIN public.claim_citations cc ON cc.claim_id = cl.id
            WHERE cl.story_id = %s::uuid
            GROUP BY cl.id, cl.statement, cl.verification_status, cl.is_analysis, cl.created_at
            ORDER BY cl.created_at ASC;
            """,
            (story_uuid,),
        )
        claims = [
            Claim(
                id=r[0],
                statement=r[1],
                verification_status=r[2],
                is_analysis=bool(r[3]),
                citation_ids=list(r[4] or []),
            )
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT DISTINCT
              cit.id::text,
              cit.source_id::text,
              cit.publisher,
              cit.title,
              cit.url,
              cit.published_at,
              cit.excerpt
            FROM public.citations cit
            JOIN public.claim_citations cc ON cc.citation_id = cit.id
            JOIN public.claims cl ON cl.id = cc.claim_id
            WHERE cl.story_id = %s::uuid
            ORDER BY cit.published_at ASC;
            """,
            (story_uuid,),
        )
        citations = [
            Citation(
                id=r[0],
                source_id=r[1],
                publisher=r[2],
                title=r[3],
                url=r[4],
                published_at=r[5],
                excerpt=r[6],
            )
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT id::text, story_id::text, summary, correction_type, corrected_at, version
            FROM public.corrections
            WHERE story_id = %s::uuid
            ORDER BY corrected_at DESC, version DESC;
            """,
            (story_uuid,),
        )
        corrections = [
            Correction(
                id=r[0],
                story_id=r[1],
                summary=r[2],
                correction_type=r[3],
                corrected_at=r[4],
                version=int(r[5]),
            )
            for r in cur.fetchall()
        ]

        primary_topic = row[7]
        topic_tags = list(row[6] or [])
        related_query = (
            _STORY_SUMMARY_SELECT
            + """
            WHERE s.status = 'published'
              AND s.id <> %s::uuid
              AND (s.primary_topic = %s OR s.topic_tags && %s::text[])
            ORDER BY s.published_at DESC NULLS LAST
            LIMIT 4;
            """
        )
        cur.execute(related_query, (story_uuid, primary_topic, topic_tags))
        related_stories = [_row_to_story_summary(r) for r in cur.fetchall()]

    primary_cit = citations[0] if citations else None
    summary_part = _row_to_story_summary(
        (
            *row[:25],
            max(1, len(citations)),
            primary_cit.publisher if primary_cit else "News of Tech Verified Source",
            primary_cit.url if primary_cit else "https://example.org",
        )
    )

    timeline = [TimelineEvent.model_validate(item) for item in (row[28] or [])]
    detail = StoryDetail(
        **summary_part.model_dump(),
        key_facts=[str(x) for x in (row[25] or [])],
        why_it_matters=str(row[26] or ""),
        explanation=str(row[27] or ""),
        timeline=timeline,
        claims=claims,
        citations=citations,
        corrections=corrections,
    )
    return StoryDetailResponse(story=detail, related_stories=related_stories)


def search_stories(
    conn: psycopg.Connection,
    *,
    q: str = "",
    topic: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> SearchResponse:
    """Search published stories using parameterized full-text and topic filters."""
    clean_q = q.strip()
    clean_topic = topic.strip() if topic and topic.strip() else None

    where_clauses = ["s.status = 'published'"]
    params: list[Any] = []

    if clean_q:
        like_pattern = f"%{clean_q}%"
        where_clauses.append(
            "("
            "to_tsvector('english', COALESCE(s.headline, '') || ' ' || COALESCE(s.summary, '') || ' ' || COALESCE(s.explanation, ''))"
            " @@ plainto_tsquery('english', %s)"
            " OR s.headline ILIKE %s"
            " OR s.summary ILIKE %s"
            " OR s.primary_topic ILIKE %s"
            " OR array_to_string(s.companies, ' ') ILIKE %s"
            ")"
        )
        params.extend([clean_q, like_pattern, like_pattern, like_pattern, like_pattern])

    if clean_topic:
        where_clauses.append(
            "(LOWER(s.primary_topic) = LOWER(%s)"
            " OR EXISTS (SELECT 1 FROM unnest(s.topic_tags) t WHERE LOWER(t) = LOWER(%s)))"
        )
        params.extend([clean_topic, clean_topic])

    where_sql = " WHERE " + " AND ".join(where_clauses)

    count_sql = f"SELECT COUNT(*)::int FROM public.stories s {where_sql};"
    items_sql = (
        _STORY_SUMMARY_SELECT
        + where_sql
        + " ORDER BY s.published_at DESC NULLS LAST, s.created_at DESC LIMIT %s OFFSET %s;"
    )

    with conn.cursor() as cur:
        cur.execute(count_sql, params)
        total_row = cur.fetchone()
        total = int(total_row[0]) if total_row else 0

        cur.execute(items_sql, [*params, limit, offset])
        items = [_row_to_story_summary(row) for row in cur.fetchall()]

    return SearchResponse(
        query=clean_q,
        topic=clean_topic,
        total=total,
        limit=limit,
        offset=offset,
        items=items,
    )
