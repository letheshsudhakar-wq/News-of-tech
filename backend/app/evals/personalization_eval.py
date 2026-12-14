from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from app.ai.llm_adapter import LLMAdapter
from app.personalization.prompt_interpreter import interpret_prompt
from app.personalization.ranking import (
    RankingCandidate,
    UserBehaviorProfile,
    rank_feed_candidates,
)
from app.schemas.contracts import (
    MediaAsset,
    PrimarySourceRef,
    PromptFilterSchema,
    StorySummary,
)


@dataclass(frozen=True)
class PromptEvalCase:
    prompt: str
    expected_topics: tuple[str, ...]
    expected_excluded: tuple[str, ...] = ()
    expected_regions: tuple[str, ...] = ()
    expected_companies: tuple[str, ...] = ()
    expected_depth: str | None = None
    expected_time_window: str | None = None


GOLDEN_PROMPT_CASES: tuple[PromptEvalCase, ...] = (
    PromptEvalCase(
        prompt="Show me Indian AI startups and funding news, but exclude gadgets.",
        expected_topics=("AI", "Startups"),
        expected_excluded=("Gadgets",),
        expected_regions=("India",),
    ),
    PromptEvalCase(
        prompt="Show me NASA space stories",
        expected_topics=("Space",),
        expected_companies=("NASA",),
    ),
    PromptEvalCase(
        prompt="Quick cybersecurity encryption briefs today",
        expected_topics=("Cybersecurity",),
        expected_depth="quick",
        expected_time_window="24h",
    ),
    PromptEvalCase(
        prompt="Deep dive into SpaceX launches without gadgets",
        expected_topics=("Space",),
        expected_excluded=("Gadgets",),
        expected_companies=("SpaceX",),
        expected_depth="deep",
    ),
    PromptEvalCase(
        prompt="European EV and battery grid updates this month",
        expected_topics=("EV & Energy",),
        expected_regions=("Europe",),
        expected_time_window="30d",
    ),
    PromptEvalCase(
        prompt="OpenAI and Google AI agent breakthroughs, no startups",
        expected_topics=("AI",),
        expected_excluded=("Startups",),
        expected_companies=("OpenAI", "Google"),
    ),
)


@dataclass
class PromptEvalReport:
    cases_total: int
    cases_passed: int
    pass_rate: float
    exclusion_accuracy: float
    failures: list[str] = field(default_factory=list)


@dataclass
class RankingEvalReport:
    ranked_relevant_rate_at_5: float
    chronological_relevant_rate_at_5: float
    ranked_publisher_diversity_at_5: float
    chronological_publisher_diversity_at_5: float
    excluded_leak_count: int
    outperforms_or_matches_chronological: bool


def evaluate_prompt_interpreter(
    adapter: LLMAdapter | None = None,
) -> PromptEvalReport:
    """Evaluate prompt-to-filter accuracy across golden natural-language test cases."""
    passed = 0
    exclusion_hits = 0
    exclusion_total = 0
    failures: list[str] = []

    for case in GOLDEN_PROMPT_CASES:
        parsed, _ = interpret_prompt(case.prompt, adapter=adapter)
        topics_set = set(parsed.topics)
        excluded_set = set(parsed.excluded_topics)
        regions_set = set(parsed.regions)
        companies_set = set(parsed.companies)

        ok = True
        if not set(case.expected_topics).issubset(topics_set):
            ok = False
        if not set(case.expected_excluded).issubset(excluded_set):
            ok = False
        if set(case.expected_excluded) & topics_set:
            ok = False
        if not set(case.expected_regions).issubset(regions_set):
            ok = False
        if not set(case.expected_companies).issubset(companies_set):
            ok = False
        if case.expected_depth and parsed.preferred_depth != case.expected_depth:
            ok = False
        if case.expected_time_window and parsed.time_window != case.expected_time_window:
            ok = False

        if case.expected_excluded:
            exclusion_total += 1
            if set(case.expected_excluded).issubset(excluded_set) and not (
                set(case.expected_excluded) & topics_set
            ):
                exclusion_hits += 1

        if ok:
            passed += 1
        else:
            failures.append(f"Prompt '{case.prompt}' -> got {parsed.model_dump()}")

    total = len(GOLDEN_PROMPT_CASES)
    return PromptEvalReport(
        cases_total=total,
        cases_passed=passed,
        pass_rate=round(passed / total, 4),
        exclusion_accuracy=round(exclusion_hits / max(1, exclusion_total), 4),
        failures=failures,
    )


def _bench_story(
    story_id: str,
    *,
    topic: str,
    tags: list[str],
    region: str,
    publisher: str,
    hours_ago: float,
) -> StorySummary:
    now = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)
    pub = now - timedelta(hours=hours_ago)
    return StorySummary(
        id=story_id,
        slug=f"slug-{story_id}",
        cluster_id=f"cluster-{story_id}",
        headline=f"{topic} story {story_id}",
        summary="Benchmark story",
        section="general",
        topic_tags=tags,
        primary_topic=topic,
        region=region,
        companies=[],
        read_time_minutes=4,
        is_breaking=False,
        status="published",
        published_at=pub,
        updated_at=pub,
        media=MediaAsset(
            id=f"m-{story_id}",
            kind="editorial_illustration",
            poster_url="/images/hero-ai.svg",
            video_url=None,
            duration_seconds=None,
            alt_text=story_id,
            caption=None,
            is_generated=True,
            provenance="News of Tech",
            license_status="ai_generated_labeled",
        ),
        source_count=1,
        primary_source=PrimarySourceRef(publisher=publisher, url="https://example.org"),
    )


def evaluate_ranking_vs_chronological() -> RankingEvalReport:
    """Compare 35/25/20/10/10 baseline ranker against a pure chronological feed."""
    now = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)
    # Newest items are off-topic gadgets or repeated single-publisher items
    candidates = [
        RankingCandidate(
            _bench_story("g1", topic="Gadgets", tags=["Gadgets"], region="US", publisher="Pub G", hours_ago=0.5),
            source_quality=0.8,
        ),
        RankingCandidate(
            _bench_story("sp1", topic="Space", tags=["Space"], region="US", publisher="Pub S", hours_ago=1.0),
            source_quality=0.8,
        ),
        RankingCandidate(
            _bench_story("g2", topic="Gadgets", tags=["Gadgets"], region="Global", publisher="Pub G", hours_ago=1.5),
            source_quality=0.7,
        ),
        RankingCandidate(
            _bench_story("ai-rep-1", topic="AI", tags=["AI"], region="India", publisher="Pub A", hours_ago=2.0),
            source_quality=0.9,
        ),
        RankingCandidate(
            _bench_story("ai-rep-2", topic="AI", tags=["AI"], region="India", publisher="Pub A", hours_ago=2.2),
            source_quality=0.85,
        ),
        RankingCandidate(
            _bench_story("ai-rep-3", topic="AI", tags=["AI"], region="India", publisher="Pub A", hours_ago=2.4),
            source_quality=0.85,
        ),
        RankingCandidate(
            _bench_story("ai-ind-1", topic="AI", tags=["AI", "Startups"], region="India", publisher="Pub B", hours_ago=4.0),
            source_quality=0.92,
        ),
        RankingCandidate(
            _bench_story("st-ind-1", topic="Startups", tags=["Startups", "AI"], region="India", publisher="Pub C", hours_ago=5.0),
            source_quality=0.90,
        ),
    ]

    filters = PromptFilterSchema(
        topics=["AI", "Startups"],
        excluded_topics=["Gadgets"],
        regions=["India"],
        time_window="7d",
    )
    profile = UserBehaviorProfile(
        preferred_topics={"ai", "startups"},
        muted_topics=set(),
        hidden_story_ids=set(),
        topic_scores={"ai": 3.0, "startups": 2.0},
        personalization_enabled=True,
    )

    relevant_ids = {"ai-rep-1", "ai-rep-2", "ai-rep-3", "ai-ind-1", "st-ind-1"}
    ranked_top5 = rank_feed_candidates(candidates, filters=filters, profile=profile, limit=5, now=now)
    chrono_top5 = [
        c.story
        for c in sorted(candidates, key=lambda c: c.story.published_at, reverse=True)[:5]
    ]

    ranked_rel = sum(1 for s in ranked_top5 if s.id in relevant_ids) / max(1, len(ranked_top5))
    chrono_rel = sum(1 for s in chrono_top5 if s.id in relevant_ids) / max(1, len(chrono_top5))

    ranked_div = len({s.primary_source.publisher for s in ranked_top5}) / max(1, len(ranked_top5))
    chrono_div = len({s.primary_source.publisher for s in chrono_top5}) / max(1, len(chrono_top5))

    excluded_leaks = sum(1 for s in ranked_top5 if "Gadgets" in {s.primary_topic, *s.topic_tags})

    return RankingEvalReport(
        ranked_relevant_rate_at_5=round(ranked_rel, 4),
        chronological_relevant_rate_at_5=round(chrono_rel, 4),
        ranked_publisher_diversity_at_5=round(ranked_div, 4),
        chronological_publisher_diversity_at_5=round(chrono_div, 4),
        excluded_leak_count=excluded_leaks,
        outperforms_or_matches_chronological=(
            ranked_rel > chrono_rel and excluded_leaks == 0 and ranked_div >= chrono_div
        ),
    )
