from dataclasses import dataclass, field
import psycopg

from app.db.stories_repo import fetch_story_detail
from app.ingestion.normalize import UnsafeUrlError, canonicalize_url
from app.schemas.contracts import StoryDetail


@dataclass
class EditorialEvalMetrics:
    """Citation, factual claim support, and provenance evaluation metrics."""

    total_stories: int = 0
    stories_with_valid_citations: int = 0
    source_link_coverage: float = 0.0
    total_factual_claims: int = 0
    supported_factual_claims: int = 0
    claim_support_rate: float = 0.0
    disputed_or_unconfirmed_published: int = 0
    media_provenance_coverage: float = 0.0
    passes_beta_targets: bool = False
    issues: list[str] = field(default_factory=list)


def _has_valid_url(url: str) -> bool:
    try:
        canonicalize_url(url)
        return True
    except UnsafeUrlError:
        return False


def evaluate_stories(stories: list[StoryDetail]) -> EditorialEvalMetrics:
    """Evaluate a collection of stories against Blueprint beta factual & citation targets."""
    if not stories:
        return EditorialEvalMetrics(issues=["No published stories available to evaluate."])

    issues: list[str] = []
    stories_with_links = 0
    stories_with_provenance = 0
    total_factual_claims = 0
    supported_factual_claims = 0
    disputed_or_unconfirmed = 0

    for story in stories:
        valid_cit_ids = {
            cit.id
            for cit in story.citations
            if _has_valid_url(cit.url)
        }
        if valid_cit_ids:
            stories_with_links += 1
        else:
            issues.append(f"Story '{story.slug}' lacks a valid source citation URL.")

        if story.media.provenance.strip() and (
            not story.media.is_generated or story.media.license_status == "ai_generated_labeled"
        ):
            stories_with_provenance += 1
        else:
            issues.append(f"Story '{story.slug}' has incomplete media provenance/labeling.")

        for claim in story.claims:
            if claim.verification_status in {"disputed", "unconfirmed"} and story.status == "published":
                disputed_or_unconfirmed += 1
                issues.append(
                    f"Published story '{story.slug}' contains {claim.verification_status} claim."
                )

            if not claim.is_analysis:
                total_factual_claims += 1
                has_valid_link = any(cid in valid_cit_ids for cid in claim.citation_ids)
                if claim.verification_status == "verified" and has_valid_link:
                    supported_factual_claims += 1
                else:
                    issues.append(
                        f"Unsupported factual claim in '{story.slug}': '{claim.statement[:60]}'"
                    )

    total_stories = len(stories)
    source_link_coverage = stories_with_links / total_stories
    media_provenance_coverage = stories_with_provenance / total_stories
    claim_support_rate = (
        supported_factual_claims / total_factual_claims
        if total_factual_claims > 0
        else 0.0
    )

    passes = (
        source_link_coverage == 1.0
        and claim_support_rate >= 0.90
        and disputed_or_unconfirmed == 0
        and media_provenance_coverage == 1.0
    )

    return EditorialEvalMetrics(
        total_stories=total_stories,
        stories_with_valid_citations=stories_with_links,
        source_link_coverage=round(source_link_coverage, 4),
        total_factual_claims=total_factual_claims,
        supported_factual_claims=supported_factual_claims,
        claim_support_rate=round(claim_support_rate, 4),
        disputed_or_unconfirmed_published=disputed_or_unconfirmed,
        media_provenance_coverage=round(media_provenance_coverage, 4),
        passes_beta_targets=passes,
        issues=issues,
    )


def evaluate_live_published_stories(
    conn: psycopg.Connection,
    *,
    limit: int = 50,
) -> EditorialEvalMetrics:
    """Load published stories from PostgreSQL and evaluate citation/claim quality."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text
            FROM public.stories
            WHERE status = 'published'
            ORDER BY published_at DESC NULLS LAST
            LIMIT %s;
            """,
            (limit,),
        )
        story_ids = [str(row[0]) for row in cur.fetchall()]

    details = [fetch_story_detail(conn, sid).story for sid in story_ids]
    return evaluate_stories(details)
