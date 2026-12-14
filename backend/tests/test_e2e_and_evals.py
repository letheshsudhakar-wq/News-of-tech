from datetime import datetime, timezone

from app.ai.agents.research_agent import (
    CorroboratedFact,
    SourceEvidenceItem,
    _LLMResearchOutput,
    run_research_agent,
)
from app.ai.agents.verification_agent import run_verification_agent
from app.ai.agents.visual_agent import run_visual_agent
from app.ai.agents.writing_agent import DraftClaim, StoryDraft, run_writing_agent
from app.ai.llm_adapter import EMBEDDING_DIMENSIONS, LLMAdapter
from app.evals.editorial_eval import evaluate_stories
from app.evals.personalization_eval import (
    evaluate_prompt_interpreter,
    evaluate_ranking_vs_chronological,
)
from app.ingestion.feed_parser import parse_feed_xml
from app.personalization.prompt_interpreter import interpret_prompt_deterministic
from app.personalization.ranking import RankingCandidate, rank_feed_candidates
from app.schemas.contracts import (
    Citation,
    Claim,
    MediaAsset,
    PrimarySourceRef,
    StoryDetail,
    StorySummary,
)


class _E2EStubLLM(LLMAdapter):
    def __init__(self, responses: list[object]) -> None:
        self._responses = list(responses)

    def generate_structured(self, *, system_prompt, user_prompt, response_model, temperature=0.2):
        return self._responses.pop(0)

    def embed_texts(self, texts, *, dimensions=EMBEDDING_DIMENSIONS):
        return [[0.1] * dimensions for _ in texts]


def test_editorial_eval_passes_grounded_and_flags_unsupported() -> None:
    now = datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc)
    good_story = StoryDetail(
        id="s-good",
        slug="good-story",
        cluster_id="c-1",
        headline="Verified Space Launch Telemetry",
        summary="Telemetry verified across primary announcement.",
        section="lead",
        topic_tags=["Space"],
        primary_topic="Space",
        region="Global",
        companies=["NASA"],
        read_time_minutes=4,
        is_breaking=False,
        status="published",
        published_at=now,
        updated_at=now,
        media=MediaAsset(
            id="m-1",
            kind="editorial_illustration",
            poster_url="/images/visual-space.svg",
            video_url=None,
            duration_seconds=None,
            alt_text="Space launch",
            caption="Labeled illustration",
            is_generated=True,
            provenance="News of Tech Studio",
            license_status="ai_generated_labeled",
        ),
        source_count=1,
        primary_source=PrimarySourceRef(publisher="NASA", url="https://www.nasa.gov/launch"),
        key_facts=["Launch occurred at 10:00 UTC."],
        why_it_matters="Supports orbital science.",
        explanation="Detailed explanation.",
        timeline=[],
        claims=[
            Claim(
                id="cl-1",
                statement="Launch occurred at 10:00 UTC.",
                verification_status="verified",
                citation_ids=["cit-1"],
                is_analysis=False,
            )
        ],
        citations=[
            Citation(
                id="cit-1",
                source_id="src-1",
                publisher="NASA",
                title="Launch Update",
                url="https://www.nasa.gov/launch",
                published_at=now,
                excerpt="Launch occurred at 10:00 UTC.",
            )
        ],
        corrections=[],
    )

    ok_eval = evaluate_stories([good_story])
    assert ok_eval.passes_beta_targets is True
    assert ok_eval.source_link_coverage == 1.0
    assert ok_eval.claim_support_rate == 1.0
    assert ok_eval.disputed_or_unconfirmed_published == 0

    bad_story = good_story.model_copy(
        update={
            "claims": [
                Claim(
                    id="cl-bad",
                    statement="Unverified claim without citation.",
                    verification_status="unconfirmed",
                    citation_ids=[],
                    is_analysis=False,
                )
            ]
        }
    )
    bad_eval = evaluate_stories([bad_story])
    assert bad_eval.passes_beta_targets is False
    assert bad_eval.disputed_or_unconfirmed_published == 1


def test_prompt_and_ranking_eval_benchmarks_pass() -> None:
    prompt_report = evaluate_prompt_interpreter()
    assert prompt_report.pass_rate == 1.0
    assert prompt_report.exclusion_accuracy == 1.0

    ranking_report = evaluate_ranking_vs_chronological()
    assert ranking_report.excluded_leak_count == 0
    assert ranking_report.ranked_relevant_rate_at_5 > ranking_report.chronological_relevant_rate_at_5
    assert ranking_report.outperforms_or_matches_chronological is True


def test_end_to_end_ingestion_to_verification_to_prompt_feed() -> None:
    rss_xml = b"""<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <title>Official Space News</title>
        <item>
          <title>NASA Tests 300kW Solar Electric Thruster in 2026</title>
          <link>https://www.nasa.gov/missions/solar-thruster?utm_source=rss</link>
          <pubDate>Mon, 14 Dec 2026 09:00:00 GMT</pubDate>
          <description>Engineers verified a 300kW Hall-effect thruster during 2026 vacuum testing.</description>
        </item>
      </channel>
    </rss>
    """
    ingested = parse_feed_xml(rss_xml, publisher="NASA News Releases")
    assert len(ingested) == 1
    item = ingested[0]
    assert item.canonical_url == "https://www.nasa.gov/missions/solar-thruster"

    evidence = [
        SourceEvidenceItem(
            raw_item_id="raw-e2e-1",
            source_id="src-e2e-1",
            publisher=item.publisher,
            title=item.title,
            canonical_url=item.canonical_url,
            published_at=item.published_at.isoformat(),
            permitted_excerpt=item.permitted_excerpt,
        )
    ]

    stub_llm = _E2EStubLLM(
        [
            _LLMResearchOutput(
                corroborated_facts=[
                    CorroboratedFact(
                        fact="Engineers verified a 300kW Hall-effect thruster during 2026 vacuum testing.",
                        citation_item_ids=["raw-e2e-1"],
                    )
                ],
                entities_mentioned=["NASA"],
            ),
            StoryDraft(
                headline="NASA Completes 2026 Vacuum Test of 300kW Electric Thruster",
                summary="Engineers tested a 300kW solar electric thruster in vacuum chambers in 2026.",
                key_facts=["The Hall-effect thruster is rated at 300kW."],
                why_it_matters="High-power electric propulsion reduces propellant mass for deep-space cargo.",
                explanation="During 2026 testing, teams validated thermal and thrust profiles.",
                claims=[
                    DraftClaim(
                        statement="Engineers verified a 300kW Hall-effect thruster during 2026 vacuum testing.",
                        is_analysis=False,
                        citation_item_ids=["raw-e2e-1"],
                    )
                ],
                topic_tags=["Space"],
                primary_topic="Space",
                region="US",
                companies=["NASA"],
                section="lead",
                read_time_minutes=3,
            ),
        ]
    )

    brief = run_research_agent(
        cluster_id="c-e2e",
        canonical_title=item.title,
        source_items=evidence,
        adapter=stub_llm,
    )
    draft = run_writing_agent(research=brief, source_items=evidence, adapter=stub_llm)
    decision = run_verification_agent(draft=draft, research=brief, source_items=evidence)
    visual = run_visual_agent(draft)

    assert decision.passed is True
    assert visual.poster_url == "/images/visual-space.svg"

    now = datetime.now(timezone.utc)
    published_detail = StoryDetail(
        id="story-e2e-1",
        slug="nasa-300kw-thruster-2026",
        cluster_id="c-e2e",
        headline=draft.headline,
        summary=draft.summary,
        section="lead",
        topic_tags=draft.topic_tags,
        primary_topic=draft.primary_topic,
        region=draft.region,
        companies=draft.companies,
        read_time_minutes=draft.read_time_minutes,
        is_breaking=False,
        status="published",
        published_at=now,
        updated_at=now,
        media=MediaAsset(
            id="m-e2e",
            kind="editorial_illustration",
            poster_url=visual.poster_url,
            video_url=None,
            duration_seconds=None,
            alt_text=visual.alt_text,
            caption=visual.caption,
            is_generated=visual.is_generated,
            provenance=visual.provenance,
            license_status="ai_generated_labeled",
        ),
        source_count=1,
        primary_source=PrimarySourceRef(publisher=item.publisher, url=item.canonical_url),
        key_facts=draft.key_facts,
        why_it_matters=draft.why_it_matters,
        explanation=draft.explanation,
        timeline=[],
        claims=[
            Claim(
                id="cl-e2e-1",
                statement=decision.claim_results[0].statement,
                verification_status=decision.claim_results[0].verification_status,
                citation_ids=["cit-e2e-1"],
                is_analysis=False,
            )
        ],
        citations=[
            Citation(
                id="cit-e2e-1",
                source_id="src-e2e-1",
                publisher=item.publisher,
                title=item.title,
                url=item.canonical_url,
                published_at=item.published_at,
                excerpt=item.permitted_excerpt,
            )
        ],
        corrections=[],
    )

    assert evaluate_stories([published_detail]).passes_beta_targets is True

    filters = interpret_prompt_deterministic("Show me NASA space stories, no gadgets")
    assert "Space" in filters.topics
    assert "NASA" in filters.companies
    assert "Gadgets" in filters.excluded_topics

    summary = StorySummary.model_validate(published_detail.model_dump())
    ranked = rank_feed_candidates([RankingCandidate(story=summary, source_quality=0.92)], filters=filters, now=now)
    assert [s.id for s in ranked] == ["story-e2e-1"]
