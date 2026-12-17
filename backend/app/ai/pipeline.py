from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import json
import re
import time
import psycopg

from app.ai.agents.research_agent import SourceEvidenceItem, run_research_agent
from app.ai.agents.verification_agent import VerificationDecision, run_verification_agent
from app.ai.agents.visual_agent import run_visual_agent
from app.ai.agents.writing_agent import run_writing_agent
from app.ai.clustering import format_vector_literal
from app.ai.llm_adapter import (
    EMBEDDING_DIMENSIONS,
    LLMAdapter,
    LLMError,
    deterministic_hash_embedding,
)


class EditorialEntityNotFoundError(LookupError):
    """Raised when a target cluster or story is missing."""


class EditorialPolicyError(ValueError):
    """Raised when an editorial action violates publishing policy (e.g. zero citations)."""


@dataclass
class PipelineStoryResult:
    """Result of running one cluster through the AI editorial pipeline."""

    cluster_id: str
    story_id: str
    slug: str
    headline: str
    status: str
    verification_passed: bool
    hold_reasons: list[str] = field(default_factory=list)


@dataclass
class PipelineBatchReport:
    """Summary of a batch run across pending event clusters."""

    clusters_attempted: int = 0
    stories_created: int = 0
    stories_published: int = 0
    stories_held_for_review: int = 0
    results: list[PipelineStoryResult] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def _make_story_slug(headline: str, cluster_id: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", headline.lower()).strip("-")[:64] or "story"
    suffix = hashlib.sha1(cluster_id.encode("utf-8")).hexdigest()[:8]
    return f"{base}-{suffix}"


def _safe_story_embedding(adapter: LLMAdapter, text: str) -> list[float]:
    try:
        vecs = adapter.embed_texts([text], dimensions=EMBEDDING_DIMENSIONS)
        if vecs:
            return vecs[0]
    except Exception:
        pass
    return deterministic_hash_embedding(text, dimensions=EMBEDDING_DIMENSIONS)


def load_cluster_evidence(
    conn: psycopg.Connection,
    cluster_id: str,
) -> tuple[str, list[SourceEvidenceItem]]:
    """Fetch an event cluster's canonical title and linked raw_items."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT canonical_title FROM public.event_clusters WHERE id = %s::uuid;",
            (cluster_id,),
        )
        cluster_row = cur.fetchone()
        if cluster_row is None:
            raise EditorialEntityNotFoundError(f"Event cluster '{cluster_id}' not found.")
        canonical_title = str(cluster_row[0])

        cur.execute(
            """
            SELECT
              r.id::text,
              r.source_id::text,
              r.publisher,
              r.title,
              r.canonical_url,
              r.published_at,
              r.permitted_excerpt
            FROM public.raw_items r
            JOIN public.event_cluster_items eci ON eci.raw_item_id = r.id
            WHERE eci.cluster_id = %s::uuid
            ORDER BY r.published_at ASC;
            """,
            (cluster_id,),
        )
        items = [
            SourceEvidenceItem(
                raw_item_id=str(r[0]),
                source_id=str(r[1]),
                publisher=str(r[2]),
                title=str(r[3]),
                canonical_url=str(r[4]),
                published_at=r[5].astimezone(timezone.utc).isoformat()
                if isinstance(r[5], datetime)
                else str(r[5]),
                permitted_excerpt=str(r[6] or ""),
            )
            for r in cur.fetchall()
        ]
    return canonical_title, items


def process_cluster_through_pipeline(
    conn: psycopg.Connection,
    *,
    cluster_id: str,
    adapter: LLMAdapter,
    auto_publish_verified: bool = False,
) -> PipelineStoryResult:
    """Run Research -> Writing -> Verification -> Visual and persist story + audit trail."""
    canonical_title, source_items = load_cluster_evidence(conn, cluster_id)
    if not source_items:
        raise EditorialPolicyError(f"Cluster '{cluster_id}' has no source items.")

    research = run_research_agent(
        cluster_id=cluster_id,
        canonical_title=canonical_title,
        source_items=source_items,
        adapter=adapter,
    )
    draft = run_writing_agent(
        research=research,
        source_items=source_items,
        adapter=adapter,
    )
    verification: VerificationDecision = run_verification_agent(
        draft=draft,
        research=research,
        source_items=source_items,
    )
    visual = run_visual_agent(draft)

    final_status = (
        "published"
        if (auto_publish_verified and verification.passed)
        else verification.recommended_status
    )
    published_at = datetime.now(timezone.utc) if final_status == "published" else None
    story_slug = _make_story_slug(draft.headline, cluster_id)
    story_vec = _safe_story_embedding(adapter, f"{draft.headline}\n{draft.summary}")

    items_by_id = {item.raw_item_id: item for item in source_items}
    timeline_json = json.dumps([e.model_dump() for e in draft.timeline])
    key_facts_json = json.dumps(draft.key_facts)

    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO public.media_assets (
                  kind, poster_url, video_url, duration_seconds,
                  alt_text, caption, is_generated, provenance, license_status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id::text;
                """,
                (
                    visual.kind,
                    visual.poster_url,
                    visual.video_url,
                    visual.duration_seconds,
                    visual.alt_text,
                    visual.caption,
                    visual.is_generated,
                    visual.provenance,
                    visual.license_status,
                ),
            )
            media_id = str(cur.fetchone()[0])  # type: ignore[index]

            cur.execute(
                """
                INSERT INTO public.stories (
                  slug, cluster_id, media_asset_id, headline, summary,
                  key_facts, why_it_matters, explanation, timeline,
                  section, topic_tags, primary_topic, region, companies,
                  read_time_minutes, is_breaking, status, embedding, published_at
                )
                VALUES (
                  %s, %s::uuid, %s::uuid, %s, %s,
                  %s::jsonb, %s, %s, %s::jsonb,
                  %s, %s, %s, %s, %s,
                  %s, %s, %s, %s::vector, %s
                )
                RETURNING id::text;
                """,
                (
                    story_slug,
                    cluster_id,
                    media_id,
                    draft.headline,
                    draft.summary,
                    key_facts_json,
                    draft.why_it_matters,
                    draft.explanation,
                    timeline_json,
                    draft.section,
                    draft.topic_tags,
                    draft.primary_topic,
                    draft.region,
                    draft.companies,
                    draft.read_time_minutes,
                    draft.is_breaking,
                    final_status,
                    format_vector_literal(story_vec),
                    published_at,
                ),
            )
            story_id = str(cur.fetchone()[0])  # type: ignore[index]

            # Persist one citation row per cited raw_item (plus primary source fallback)
            cited_raw_ids: set[str] = set()
            for cr in verification.claim_results:
                cited_raw_ids.update(cr.citation_item_ids)
            if not cited_raw_ids:
                cited_raw_ids.add(source_items[0].raw_item_id)

            raw_id_to_citation_id: dict[str, str] = {}
            for raw_id in sorted(cited_raw_ids):
                ev = items_by_id.get(raw_id)
                if ev is None:
                    continue
                cur.execute(
                    """
                    INSERT INTO public.citations (
                      source_id, raw_item_id, publisher, title, url, published_at, excerpt
                    )
                    VALUES (%s::uuid, %s::uuid, %s, %s, %s, %s, %s)
                    RETURNING id::text;
                    """,
                    (
                        ev.source_id,
                        ev.raw_item_id,
                        ev.publisher,
                        ev.title,
                        ev.canonical_url,
                        ev.published_at,
                        ev.permitted_excerpt,
                    ),
                )
                raw_id_to_citation_id[raw_id] = str(cur.fetchone()[0])  # type: ignore[index]

            for cr in verification.claim_results:
                cur.execute(
                    """
                    INSERT INTO public.claims (
                      story_id, statement, verification_status, is_analysis, confidence_notes
                    )
                    VALUES (%s::uuid, %s, %s, %s, %s)
                    RETURNING id::text;
                    """,
                    (
                        story_id,
                        cr.statement,
                        cr.verification_status,
                        cr.is_analysis,
                        cr.notes,
                    ),
                )
                claim_id = str(cur.fetchone()[0])  # type: ignore[index]
                for raw_id in cr.citation_item_ids:
                    cit_id = raw_id_to_citation_id.get(raw_id)
                    if cit_id:
                        cur.execute(
                            """
                            INSERT INTO public.claim_citations (claim_id, citation_id)
                            VALUES (%s::uuid, %s::uuid)
                            ON CONFLICT DO NOTHING;
                            """,
                            (claim_id, cit_id),
                        )

            cur.execute(
                """
                INSERT INTO public.editorial_audit_logs (
                  actor_id, action, entity_type, entity_id, details
                )
                VALUES (NULL, %s, 'story', %s, %s::jsonb);
                """,
                (
                    "pipeline_generated",
                    story_id,
                    json.dumps(
                        {
                            "cluster_id": cluster_id,
                            "status": final_status,
                            "verification_passed": verification.passed,
                            "hold_reasons": verification.hold_reasons,
                        }
                    ),
                ),
            )

    return PipelineStoryResult(
        cluster_id=cluster_id,
        story_id=story_id,
        slug=story_slug,
        headline=draft.headline,
        status=final_status,
        verification_passed=verification.passed,
        hold_reasons=verification.hold_reasons,
    )


def run_editorial_pipeline(
    conn: psycopg.Connection,
    adapter: LLMAdapter,
    *,
    max_clusters: int = 5,
    auto_publish_verified: bool = False,
    delay_seconds: float = 0.0,
) -> PipelineBatchReport:
    """Process clusters without stories through the editorial pipeline safely."""
    report = PipelineBatchReport()
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT ec.id::text
            FROM public.event_clusters ec
            LEFT JOIN public.stories s ON s.cluster_id = ec.id
            WHERE s.id IS NULL
              AND ec.item_count >= 1
            ORDER BY ec.item_count DESC, ec.last_updated_at DESC
            LIMIT %s;
            """,
            (max_clusters,),
        )
        cluster_ids = [str(r[0]) for r in cur.fetchall()]

    for idx, cluster_id in enumerate(cluster_ids):
        if idx > 0 and delay_seconds > 0:
            time.sleep(delay_seconds)
        report.clusters_attempted += 1
        try:
            res = process_cluster_through_pipeline(
                conn,
                cluster_id=cluster_id,
                adapter=adapter,
                auto_publish_verified=auto_publish_verified,
            )
            report.results.append(res)
            report.stories_created += 1
            if res.status == "published":
                report.stories_published += 1
            elif res.status == "pending_review":
                report.stories_held_for_review += 1
        except (LLMError, EditorialPolicyError, ValueError, Exception) as exc:
            report.errors.append(f"Cluster {cluster_id}: {type(exc).__name__}: {exc}")

    return report


def list_review_queue(
    conn: psycopg.Connection,
    *,
    statuses: tuple[str, ...] = ("pending_review", "approved"),
    limit: int = 50,
) -> list[dict[str, object]]:
    """Return stories awaiting editorial approval or publishing."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT
              s.id::text,
              s.slug,
              s.headline,
              s.primary_topic,
              s.status,
              s.created_at,
              COUNT(DISTINCT cit.id)::int AS citation_count,
              COUNT(DISTINCT cl.id) FILTER (WHERE cl.verification_status <> 'verified')::int AS unverified_claims
            FROM public.stories s
            LEFT JOIN public.claims cl ON cl.story_id = s.id
            LEFT JOIN public.claim_citations cc ON cc.claim_id = cl.id
            LEFT JOIN public.citations cit ON cit.id = cc.citation_id
            WHERE s.status = ANY(%s)
            GROUP BY s.id, s.slug, s.headline, s.primary_topic, s.status, s.created_at
            ORDER BY s.created_at DESC
            LIMIT %s;
            """,
            (list(statuses), limit),
        )
        return [
            {
                "story_id": str(r[0]),
                "slug": str(r[1]),
                "headline": str(r[2]),
                "primary_topic": str(r[3]),
                "status": str(r[4]),
                "created_at": r[5],
                "citation_count": int(r[6]),
                "unverified_claims": int(r[7]),
            }
            for r in cur.fetchall()
        ]


def approve_and_publish_story(
    conn: psycopg.Connection,
    *,
    story_id: str,
    actor_id: str,
    publish: bool = True,
) -> dict[str, object]:
    """Approve or publish a story after verifying at least one source citation exists."""
    target_status = "published" if publish else "approved"
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT s.id::text, s.status, COUNT(DISTINCT cit.id)::int
                FROM public.stories s
                LEFT JOIN public.claims cl ON cl.story_id = s.id
                LEFT JOIN public.claim_citations cc ON cc.claim_id = cl.id
                LEFT JOIN public.citations cit ON cit.id = cc.citation_id
                WHERE s.id::text = %s OR s.slug = %s
                GROUP BY s.id, s.status
                LIMIT 1;
                """,
                (story_id, story_id),
            )
            row = cur.fetchone()
            if row is None:
                raise EditorialEntityNotFoundError(f"Story '{story_id}' not found.")

            resolved_id = str(row[0])
            citation_count = int(row[2])
            if citation_count < 1:
                raise EditorialPolicyError(
                    "Cannot publish or approve a story with zero source citations."
                )

            cur.execute(
                """
                UPDATE public.stories
                SET status = %s,
                    published_at = CASE
                      WHEN %s = 'published' THEN COALESCE(published_at, NOW())
                      ELSE published_at
                    END
                WHERE id = %s::uuid
                RETURNING id::text, status, published_at;
                """,
                (target_status, target_status, resolved_id),
            )
            updated = cur.fetchone()
            cur.execute(
                """
                INSERT INTO public.editorial_audit_logs (
                  actor_id, action, entity_type, entity_id, details
                )
                VALUES (%s::uuid, %s, 'story', %s, %s::jsonb);
                """,
                (
                    actor_id,
                    f"story_{target_status}",
                    resolved_id,
                    json.dumps({"citation_count": citation_count}),
                ),
            )
    return {
        "story_id": str(updated[0]),  # type: ignore[index]
        "status": str(updated[1]),  # type: ignore[index]
        "published_at": updated[2],  # type: ignore[index]
    }


def reject_story(
    conn: psycopg.Connection,
    *,
    story_id: str,
    actor_id: str,
    reason: str,
) -> dict[str, object]:
    """Return a story to draft (or retract if already published) with audit logging."""
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id::text, status FROM public.stories WHERE id::text = %s OR slug = %s LIMIT 1;",
                (story_id, story_id),
            )
            row = cur.fetchone()
            if row is None:
                raise EditorialEntityNotFoundError(f"Story '{story_id}' not found.")
            resolved_id = str(row[0])
            new_status = "retracted" if row[1] == "published" else "draft"

            cur.execute(
                "UPDATE public.stories SET status = %s WHERE id = %s::uuid RETURNING status;",
                (new_status, resolved_id),
            )
            cur.execute(
                """
                INSERT INTO public.editorial_audit_logs (
                  actor_id, action, entity_type, entity_id, details
                )
                VALUES (%s::uuid, 'story_rejected', 'story', %s, %s::jsonb);
                """,
                (actor_id, resolved_id, json.dumps({"reason": reason, "new_status": new_status})),
            )
    return {"story_id": resolved_id, "status": new_status}


def record_story_correction(
    conn: psycopg.Connection,
    *,
    story_id: str,
    actor_id: str,
    summary: str,
    correction_type: str = "correction",
) -> dict[str, object]:
    """Record a public correction, clarification, or retraction with version increment."""
    if correction_type not in {"correction", "clarification", "retraction"}:
        raise EditorialPolicyError(f"Invalid correction_type: {correction_type}")

    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id::text, status FROM public.stories WHERE id::text = %s OR slug = %s LIMIT 1;",
                (story_id, story_id),
            )
            row = cur.fetchone()
            if row is None:
                raise EditorialEntityNotFoundError(f"Story '{story_id}' not found.")
            resolved_id = str(row[0])

            cur.execute(
                "SELECT COALESCE(MAX(version), 0) + 1 FROM public.corrections WHERE story_id = %s::uuid;",
                (resolved_id,),
            )
            next_version = int(cur.fetchone()[0])  # type: ignore[index]

            cur.execute(
                """
                INSERT INTO public.corrections (
                  story_id, summary, correction_type, version, created_by
                )
                VALUES (%s::uuid, %s, %s, %s, %s::uuid)
                RETURNING id::text, corrected_at, version;
                """,
                (resolved_id, summary.strip(), correction_type, next_version, actor_id),
            )
            corr_row = cur.fetchone()

            if correction_type == "retraction":
                cur.execute(
                    "UPDATE public.stories SET status = 'retracted' WHERE id = %s::uuid;",
                    (resolved_id,),
                )

            cur.execute(
                """
                INSERT INTO public.editorial_audit_logs (
                  actor_id, action, entity_type, entity_id, details
                )
                VALUES (%s::uuid, %s, 'story', %s, %s::jsonb);
                """,
                (
                    actor_id,
                    f"story_{correction_type}",
                    resolved_id,
                    json.dumps({"version": next_version, "summary": summary.strip()}),
                ),
            )

    return {
        "id": str(corr_row[0]),  # type: ignore[index]
        "story_id": resolved_id,
        "summary": summary.strip(),
        "correction_type": correction_type,
        "corrected_at": corr_row[1],  # type: ignore[index]
        "version": int(corr_row[2]),  # type: ignore[index]
    }
