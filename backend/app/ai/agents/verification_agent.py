import re
from typing import Literal
from pydantic import BaseModel, Field

from app.ai.agents.research_agent import ResearchBrief, SourceEvidenceItem
from app.ai.agents.writing_agent import StoryDraft
from app.ingestion.normalize import UnsafeUrlError, canonicalize_url

_RUMOR_PATTERNS = (
    "rumor",
    "rumour",
    "unconfirmed",
    "allegedly",
    "reportedly leaked",
    "anonymous sources",
    "unverified",
)
_NUMBER_TOKEN_RE = re.compile(r"\b\d+(?:[.,]\d+)?%?\b")


class VerifiedClaimResult(BaseModel):
    """Per-claim verification outcome."""

    statement: str
    is_analysis: bool
    citation_item_ids: list[str]
    verification_status: Literal["verified", "unconfirmed", "disputed", "pending_review"]
    notes: str | None = None


class VerificationDecision(BaseModel):
    """Deterministic verification outcome gating editorial publishing."""

    passed: bool
    recommended_status: Literal["approved", "pending_review"]
    claim_results: list[VerifiedClaimResult] = Field(default_factory=list)
    hold_reasons: list[str] = Field(default_factory=list)


def _extract_numeric_tokens(text: str) -> set[str]:
    return {tok.rstrip(".,") for tok in _NUMBER_TOKEN_RE.findall(text)}


def run_verification_agent(
    *,
    draft: StoryDraft,
    research: ResearchBrief,
    source_items: list[SourceEvidenceItem],
) -> VerificationDecision:
    """Deterministically verify claim-to-source links, URLs, numeric consistency, and disputes."""
    hold_reasons: list[str] = []
    items_by_id = {item.raw_item_id: item for item in source_items}
    combined_source_corpus = " \n".join(
        f"{item.title} {item.permitted_excerpt} {item.published_at}"
        for item in source_items
    )
    corpus_numbers = _extract_numeric_tokens(combined_source_corpus)

    # 1. Validate underlying source URLs
    valid_source_ids: set[str] = set()
    for item in source_items:
        try:
            canonicalize_url(item.canonical_url)
            valid_source_ids.add(item.raw_item_id)
        except UnsafeUrlError:
            hold_reasons.append(f"Unsafe source URL detected on raw_item {item.raw_item_id}.")

    if not valid_source_ids:
        hold_reasons.append("Story has zero valid permitted source URLs.")

    # 2. Check research conflicts
    if research.conflicting_claims:
        hold_reasons.append(
            f"Research identified {len(research.conflicting_claims)} conflicting claim(s) across sources."
        )

    # 3. Verify every claim deterministically
    claim_results: list[VerifiedClaimResult] = []
    factual_claim_count = 0
    for claim in draft.claims:
        kept_cits = [cid for cid in claim.citation_item_ids if cid in valid_source_ids]
        lowered = claim.statement.lower()

        if not claim.is_analysis:
            factual_claim_count += 1

        # Rumor / unconfirmed marker check
        if any(marker in lowered for marker in _RUMOR_PATTERNS):
            claim_results.append(
                VerifiedClaimResult(
                    statement=claim.statement,
                    is_analysis=claim.is_analysis,
                    citation_item_ids=kept_cits,
                    verification_status="unconfirmed",
                    notes="Contains rumor or unconfirmed wording; held for human review.",
                )
            )
            hold_reasons.append(f"Unconfirmed claim marker in: '{claim.statement[:80]}'")
            continue

        # Factual claims must have at least one valid citation
        if not claim.is_analysis and not kept_cits:
            claim_results.append(
                VerifiedClaimResult(
                    statement=claim.statement,
                    is_analysis=False,
                    citation_item_ids=[],
                    verification_status="pending_review",
                    notes="Missing source citation for factual claim.",
                )
            )
            hold_reasons.append(f"Unsupported factual claim missing citation: '{claim.statement[:80]}'")
            continue

        # Numeric consistency check against cited sources (or full cluster corpus)
        if not claim.is_analysis:
            cited_corpus = " ".join(
                f"{items_by_id[cid].title} {items_by_id[cid].permitted_excerpt} {items_by_id[cid].published_at}"
                for cid in kept_cits
                if cid in items_by_id
            )
            cited_numbers = _extract_numeric_tokens(cited_corpus) | corpus_numbers
            claim_numbers = _extract_numeric_tokens(claim.statement)
            ungrounded_numbers = sorted(n for n in claim_numbers if n not in cited_numbers)
            if ungrounded_numbers:
                claim_results.append(
                    VerifiedClaimResult(
                        statement=claim.statement,
                        is_analysis=False,
                        citation_item_ids=kept_cits,
                        verification_status="disputed",
                        notes=f"Numbers not found in source text: {', '.join(ungrounded_numbers)}",
                    )
                )
                hold_reasons.append(
                    f"Numeric consistency check failed ({', '.join(ungrounded_numbers)}) in '{claim.statement[:70]}'"
                )
                continue

        claim_results.append(
            VerifiedClaimResult(
                statement=claim.statement,
                is_analysis=claim.is_analysis,
                citation_item_ids=kept_cits,
                verification_status="verified",
                notes="Grounded in cited cluster source(s)." if kept_cits else "Editorial analysis.",
            )
        )

    if factual_claim_count == 0:
        hold_reasons.append("Story must include at least one citation-backed factual claim.")

    # 4. Also verify key_facts numeric consistency against source corpus
    for kf in draft.key_facts:
        kf_nums = _extract_numeric_tokens(kf)
        missing_nums = sorted(n for n in kf_nums if n not in corpus_numbers)
        if missing_nums:
            hold_reasons.append(
                f"Key fact introduces ungrounded number(s) ({', '.join(missing_nums)})."
            )

    passed = len(hold_reasons) == 0
    return VerificationDecision(
        passed=passed,
        recommended_status="approved" if passed else "pending_review",
        claim_results=claim_results,
        hold_reasons=hold_reasons,
    )
