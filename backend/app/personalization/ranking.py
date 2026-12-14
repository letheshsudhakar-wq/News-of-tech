from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import math

from app.schemas.contracts import PromptFilterSchema, StorySummary

BASELINE_RANKING_WEIGHTS: dict[str, float] = {
    "prompt_relevance": 0.35,
    "topic_affinity": 0.25,
    "freshness": 0.20,
    "source_quality": 0.10,
    "diversity": 0.10,
}

INTERACTION_WEIGHTS: dict[str, float] = {
    "save": 3.0,
    "like": 2.0,
    "complete_read": 1.5,
    "topic_visit": 1.0,
    "hide": -3.0,
}

EVENT_TYPE_ALIASES: dict[str, str] = {
    "save": "save",
    "article_saved": "save",
    "like": "like",
    "feedback_positive": "like",
    "hide": "hide",
    "feedback_negative": "hide",
    "complete_read": "complete_read",
    "reading_completed": "complete_read",
    "topic_visit": "topic_visit",
    "topic_followed": "topic_visit",
}


@dataclass
class RankingCandidate:
    """Published story candidate enriched with source quality for personalized ranking."""

    story: StorySummary
    source_quality: float = 0.75


@dataclass
class UserBehaviorProfile:
    """Normalized behavioral topic affinities and hidden story exclusions."""

    preferred_topics: set[str]
    muted_topics: set[str]
    hidden_story_ids: set[str]
    topic_scores: dict[str, float]
    personalization_enabled: bool = True


def _time_window_cutoff(time_window: str, now: datetime) -> datetime | None:
    if time_window == "24h":
        return now - timedelta(hours=24)
    if time_window == "7d":
        return now - timedelta(days=7)
    if time_window == "30d":
        return now - timedelta(days=30)
    return None


def _prompt_relevance_score(story: StorySummary, filters: PromptFilterSchema) -> float:
    checks = 0
    hits = 0.0

    story_topics = {t.lower() for t in [story.primary_topic, *story.topic_tags]}
    story_companies = {c.lower() for c in story.companies}
    story_text = f"{story.headline} {story.summary}".lower()

    if filters.topics:
        checks += 1
        target_topics = {t.lower() for t in filters.topics}
        overlap = len(story_topics & target_topics)
        if overlap > 0:
            hits += min(1.0, overlap / max(1, len(target_topics)) + 0.35)

    if filters.regions:
        checks += 1
        target_regions = {r.lower() for r in filters.regions}
        if story.region.lower() in target_regions or any(r in story_text for r in target_regions):
            hits += 1.0

    if filters.companies:
        checks += 1
        target_companies = {c.lower() for c in filters.companies}
        if (story_companies & target_companies) or any(c in story_text for c in target_companies):
            hits += 1.0

    if checks == 0:
        return 0.5
    return min(1.0, hits / checks)


def _topic_affinity_score(story: StorySummary, profile: UserBehaviorProfile | None) -> float:
    if profile is None or not profile.personalization_enabled:
        return 0.5

    story_topics = {t.lower() for t in [story.primary_topic, *story.topic_tags]}
    best = 0.0
    if story_topics & profile.preferred_topics:
        best = max(best, 0.85)

    for topic in story_topics:
        if topic in profile.topic_scores:
            # Sigmoid-like mapping of accumulated interaction score onto [0, 1]
            raw = profile.topic_scores[topic]
            mapped = 1.0 / (1.0 + math.exp(-raw / 3.0))
            best = max(best, mapped)

    return best if best > 0 else 0.4


def _freshness_score(published_at: datetime, now: datetime) -> float:
    pub = published_at if published_at.tzinfo else published_at.replace(tzinfo=timezone.utc)
    age_hours = max(0.0, (now - pub).total_seconds() / 3600.0)
    return math.exp(-age_hours / 48.0)


def rank_feed_candidates(
    candidates: list[RankingCandidate],
    *,
    filters: PromptFilterSchema,
    profile: UserBehaviorProfile | None = None,
    limit: int = 20,
    now: datetime | None = None,
) -> list[StorySummary]:
    """Rank stories using the 35/25/20/10/10 blueprint formula with diversity re-ranking."""
    ref_now = now or datetime.now(timezone.utc)
    cutoff = _time_window_cutoff(filters.time_window, ref_now)

    excluded_topics = {t.lower() for t in filters.excluded_topics}
    if profile is not None:
        excluded_topics |= profile.muted_topics
    hidden_ids = profile.hidden_story_ids if profile is not None else set()

    filtered: list[tuple[RankingCandidate, float]] = []
    for cand in candidates:
        story = cand.story
        if story.id in hidden_ids:
            continue

        story_topics = {t.lower() for t in [story.primary_topic, *story.topic_tags]}
        if story_topics & excluded_topics:
            continue

        pub = story.published_at if story.published_at.tzinfo else story.published_at.replace(tzinfo=timezone.utc)
        if cutoff is not None and pub < cutoff:
            continue

        prompt_rel = _prompt_relevance_score(story, filters)
        # If the user asked for specific topics/regions/companies and story matches zero of them,
        # keep a small exploration floor only when prompt has no hard constraints; when prompt specifies
        # topics, require at least some relevance (> 0) unless nothing matches.
        affinity = _topic_affinity_score(story, profile)
        freshness = _freshness_score(pub, ref_now)
        quality = min(1.0, max(0.0, cand.source_quality))

        base_score = (
            BASELINE_RANKING_WEIGHTS["prompt_relevance"] * prompt_rel
            + BASELINE_RANKING_WEIGHTS["topic_affinity"] * affinity
            + BASELINE_RANKING_WEIGHTS["freshness"] * freshness
            + BASELINE_RANKING_WEIGHTS["source_quality"] * quality
        )
        filtered.append((cand, base_score))

    # If prompt specified explicit topics/regions/companies, prioritize matching items first
    has_explicit_filters = bool(filters.topics or filters.regions or filters.companies)
    if has_explicit_filters:
        strict_matches = [pair for pair in filtered if _prompt_relevance_score(pair[0].story, filters) > 0.0]
        if strict_matches:
            filtered = strict_matches

    # Greedy diversity re-ranking (penalizes repeated publishers, clusters, and topics)
    remaining = list(filtered)
    selected: list[StorySummary] = []
    publisher_counts: dict[str, int] = {}
    topic_counts: dict[str, int] = {}
    seen_clusters: set[str] = set()

    while remaining and len(selected) < limit:
        best_idx = 0
        best_total = -1.0
        for idx, (cand, base_score) in enumerate(remaining):
            story = cand.story
            pub_name = story.primary_source.publisher
            pub_penalty = 0.35 * publisher_counts.get(pub_name, 0)
            topic_penalty = 0.25 * topic_counts.get(story.primary_topic, 0)
            cluster_penalty = 0.60 if story.cluster_id in seen_clusters else 0.0
            diversity = max(0.0, 1.0 - pub_penalty - topic_penalty - cluster_penalty)

            total_score = base_score + BASELINE_RANKING_WEIGHTS["diversity"] * diversity
            if total_score > best_total:
                best_total = total_score
                best_idx = idx

        chosen_cand, _ = remaining.pop(best_idx)
        chosen = chosen_cand.story
        selected.append(chosen)
        pub_name = chosen.primary_source.publisher
        publisher_counts[pub_name] = publisher_counts.get(pub_name, 0) + 1
        topic_counts[chosen.primary_topic] = topic_counts.get(chosen.primary_topic, 0) + 1
        seen_clusters.add(chosen.cluster_id)

    return selected
