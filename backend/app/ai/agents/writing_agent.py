from typing import Literal
from pydantic import BaseModel, Field

from app.ai.agents.research_agent import ResearchBrief, SourceEvidenceItem
from app.ai.llm_adapter import LLMAdapter


class DraftClaim(BaseModel):
    """Claim produced by the Writing Agent, distinguishing facts from analysis."""

    statement: str
    is_analysis: bool = False
    citation_item_ids: list[str] = Field(default_factory=list)


class DraftTimelineEvent(BaseModel):
    """Chronological event item in a story draft."""

    date: str
    label: str
    detail: str


class StoryDraft(BaseModel):
    """Structured editorial story draft grounded in a ResearchBrief."""

    headline: str
    summary: str
    key_facts: list[str] = Field(min_length=1, max_length=6)
    why_it_matters: str
    explanation: str
    timeline: list[DraftTimelineEvent] = Field(default_factory=list)
    claims: list[DraftClaim] = Field(min_length=1)
    topic_tags: list[str] = Field(min_length=1)
    primary_topic: str
    region: str = "Global"
    companies: list[str] = Field(default_factory=list)
    section: Literal["lead", "editors_pick", "visual_brief", "in_depth", "general"] = "general"
    read_time_minutes: int = Field(default=4, ge=1, le=20)
    is_breaking: bool = False


WRITING_SYSTEM_PROMPT = """You are the Writing Agent for News of Tech (The Living Newspaper).
Write crisp, accurate, non-sensational technology journalism grounded ONLY in the supplied ResearchBrief.
Rules:
1. Do not invent numbers, dates, quotes, or facts absent from the ResearchBrief.
2. Distinguish reported facts (is_analysis=false) from implications/analysis (is_analysis=true).
3. Every reported fact claim (is_analysis=false) MUST include valid raw_item_ids in citation_item_ids.
4. Keep summary concise (Quick Read, 1-2 sentences) and explanation clear (Deep Read).
5. Use primary_topic from: AI, Startups, EV & Energy, Space, Gadgets, Cybersecurity.
"""


def run_writing_agent(
    *,
    research: ResearchBrief,
    source_items: list[SourceEvidenceItem],
    adapter: LLMAdapter,
) -> StoryDraft:
    """Synthesize a structured Quick Read & Deep Read StoryDraft from a ResearchBrief."""
    valid_ids = sorted({item.raw_item_id for item in source_items})
    facts_block = "\n".join(
        f"- {fact.fact} [citations: {', '.join(fact.citation_item_ids)}]"
        for fact in research.corroborated_facts
    ) or "- No corroborated facts extracted."

    conflicts_block = "\n".join(f"- {c}" for c in research.conflicting_claims) or "None"
    gaps_block = "\n".join(f"- {m}" for m in research.missing_evidence) or "None"
    entities_block = ", ".join(research.entities_mentioned) or "None"

    user_prompt = (
        f"Cluster Title: {research.canonical_title}\n"
        f"Valid raw_item_ids: {valid_ids}\n"
        f"Entities: {entities_block}\n\n"
        f"Corroborated Facts:\n{facts_block}\n\n"
        f"Conflicting Claims:\n{conflicts_block}\n\n"
        f"Missing Evidence:\n{gaps_block}\n"
    )

    draft = adapter.generate_structured(
        system_prompt=WRITING_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=StoryDraft,
        temperature=0.2,
    )

    # Ensure citation_item_ids only contain valid raw_item_ids from this cluster
    valid_set = set(valid_ids)
    cleaned_claims = [
        DraftClaim(
            statement=c.statement.strip(),
            is_analysis=c.is_analysis,
            citation_item_ids=[cid for cid in c.citation_item_ids if cid in valid_set],
        )
        for c in draft.claims
        if c.statement.strip()
    ]
    return draft.model_copy(update={"claims": cleaned_claims or draft.claims})
