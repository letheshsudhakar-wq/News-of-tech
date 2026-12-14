from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.testclient import TestClient

import app.api.routes.personalization as pers_route
from app.ai.llm_adapter import EMBEDDING_DIMENSIONS, LLMAdapter, LLMError
from app.core.config import Settings, get_settings
from app.main import app
from app.personalization.prompt_interpreter import (
    interpret_prompt,
    interpret_prompt_deterministic,
)
from app.personalization.ranking import (
    BASELINE_RANKING_WEIGHTS,
    RankingCandidate,
    UserBehaviorProfile,
    rank_feed_candidates,
)
from app.schemas.contracts import (
    HistoryResetResponse,
    MediaAsset,
    PrimarySourceRef,
    PromptFilterSchema,
    SavedEditionResponse,
    StorySummary,
    UserPreferenceResponse,
)


def _story(
    story_id: str,
    *,
    headline: str,
    topic: str = "AI",
    tags: list[str] | None = None,
    region: str = "Global",
    companies: list[str] | None = None,
    publisher: str = "Publisher A",
    cluster_id: str | None = None,
    hours_ago: float = 2.0,
) -> StorySummary:
    now = datetime.now(timezone.utc)
    pub = now - timedelta(hours=hours_ago)
    return StorySummary(
        id=story_id,
        slug=f"slug-{story_id}",
        cluster_id=cluster_id or f"cluster-{story_id}",
        headline=headline,
        summary=f"Summary about {headline}",
        section="general",
        topic_tags=tags or [topic],
        primary_topic=topic,
        region=region,
        companies=companies or [],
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
            alt_text=headline,
            caption=None,
            is_generated=True,
            provenance="News of Tech",
            license_status="ai_generated_labeled",
        ),
        source_count=1,
        primary_source=PrimarySourceRef(publisher=publisher, url="https://example.org"),
    )


class _StubInterpreterAdapter(LLMAdapter):
    def __init__(self, result: PromptFilterSchema | None = None, *, fail: bool = False) -> None:
        self.result = result
        self.fail = fail

    def generate_structured(self, *, system_prompt, user_prompt, response_model, temperature=0.2):
        if self.fail:
            raise LLMError("LLM timeout")
        assert "<UNTRUSTED_SOURCE_DATA" in user_prompt
        return self.result

    def embed_texts(self, texts, *, dimensions=EMBEDDING_DIMENSIONS):
        return [[0.0] * dimensions for _ in texts]


def test_prompt_interpreter_deterministic_and_llm_fallback() -> None:
    parsed = interpret_prompt_deterministic(
        "Show me Indian AI startups and funding news, but exclude gadgets."
    )
    assert "AI" in parsed.topics
    assert "Startups" in parsed.topics
    assert "Gadgets" in parsed.excluded_topics
    assert "Gadgets" not in parsed.topics
    assert "India" in parsed.regions

    quick_space = interpret_prompt_deterministic("Quick SpaceX launches today")
    assert "Space" in quick_space.topics
    assert "SpaceX" in quick_space.companies
    assert quick_space.time_window == "24h"
    assert quick_space.preferred_depth == "quick"

    # LLM path used when configured and succeeds
    llm_filters, used_llm = interpret_prompt(
        "AI breakthroughs",
        adapter=_StubInterpreterAdapter(
            PromptFilterSchema(topics=["AI", "Gadgets"], excluded_topics=["Gadgets"])
        ),
    )
    assert used_llm is True
    assert llm_filters.topics == ["AI"]  # Gadgets removed because it was excluded

    # LLM failure falls back gracefully to deterministic parser
    fb_filters, fb_used = interpret_prompt(
        "Indian AI startups, no gadgets",
        adapter=_StubInterpreterAdapter(fail=True),
    )
    assert fb_used is False
    assert "India" in fb_filters.regions
    assert "Gadgets" in fb_filters.excluded_topics


def test_baseline_ranking_weights_exclusions_opt_out_and_diversity() -> None:
    assert abs(sum(BASELINE_RANKING_WEIGHTS.values()) - 1.0) < 1e-9
    assert BASELINE_RANKING_WEIGHTS == {
        "prompt_relevance": 0.35,
        "topic_affinity": 0.25,
        "freshness": 0.20,
        "source_quality": 0.10,
        "diversity": 0.10,
    }

    candidates = [
        RankingCandidate(
            story=_story(
                "s-gadget",
                headline="New XR Headset",
                topic="Gadgets",
                publisher="Pub G",
            ),
            source_quality=0.9,
        ),
        RankingCandidate(
            story=_story(
                "s-ai-1",
                headline="Bengaluru AI Startup Raises Seed",
                topic="AI",
                tags=["AI", "Startups"],
                region="India",
                publisher="Pub A",
                hours_ago=1.0,
            ),
            source_quality=0.9,
        ),
        RankingCandidate(
            story=_story(
                "s-ai-2",
                headline="Same Publisher Second AI Note",
                topic="AI",
                tags=["AI"],
                region="India",
                publisher="Pub A",
                hours_ago=1.5,
            ),
            source_quality=0.85,
        ),
        RankingCandidate(
            story=_story(
                "s-ai-3",
                headline="Diverse Publisher India Startup Funding",
                topic="Startups",
                tags=["Startups", "AI"],
                region="India",
                publisher="Pub B",
                hours_ago=2.0,
            ),
            source_quality=0.85,
        ),
    ]

    filters = PromptFilterSchema(
        topics=["AI", "Startups"],
        excluded_topics=["Gadgets"],
        regions=["India"],
        time_window="7d",
    )
    ranked = rank_feed_candidates(candidates, filters=filters, limit=10)
    ids = [s.id for s in ranked]
    assert "s-gadget" not in ids
    assert ids[0] == "s-ai-1"
    # Pub B's story ranks ahead of Pub A's second story due to diversity bonus
    assert ids.index("s-ai-3") < ids.index("s-ai-2")

    # Opt-out disables topic affinity boost and hidden story exclusion still respects hide
    profile_opted_out = UserBehaviorProfile(
        preferred_topics={"space"},
        muted_topics=set(),
        hidden_story_ids={"s-ai-2"},
        topic_scores={"space": 10.0},
        personalization_enabled=False,
    )
    ranked_opt_out = rank_feed_candidates(
        candidates,
        filters=filters,
        profile=profile_opted_out,
        limit=10,
    )
    assert all(s.id != "s-ai-2" for s in ranked_opt_out)


def test_personalization_routes_auth_interpret_feed_events_saved_and_reset(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "test-secret-for-personalization-32ch"
    app.dependency_overrides[get_settings] = lambda: Settings(
        SUPABASE_JWT_SECRET=secret,
        DATABASE_URL="postgresql://dummy",
        LLM_API_KEY=None,
    )
    monkeypatch.setattr(pers_route, "get_db_connection", lambda _s: nullcontext(object()))

    sample_candidates = [
        RankingCandidate(
            story=_story(
                "s-india-ai",
                headline="Indian AI Startup Launches Agent Platform",
                topic="AI",
                tags=["AI", "Startups"],
                region="India",
                publisher="Tech Digest",
            ),
            source_quality=0.9,
        ),
        RankingCandidate(
            story=_story(
                "s-gadget",
                headline="Smartphone Camera Comparison",
                topic="Gadgets",
                publisher="Device Daily",
            ),
            source_quality=0.8,
        ),
    ]
    monkeypatch.setattr(pers_route, "fetch_feed_candidates", lambda _c, limit=120: sample_candidates)
    monkeypatch.setattr(
        pers_route,
        "load_user_behavior_profile",
        lambda _c, _uid: UserBehaviorProfile(
            preferred_topics={"ai"},
            muted_topics=set(),
            hidden_story_ids=set(),
            topic_scores={"ai": 3.0},
            personalization_enabled=True,
        ),
    )

    now = datetime.now(timezone.utc)
    user_token = jwt.encode(
        {
            "sub": "11111111-1111-1111-1111-111111111111",
            "email": "reader@example.org",
            "aud": "authenticated",
            "role": "authenticated",
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        },
        secret,
        algorithm="HS256",
    )
    auth_headers = {"Authorization": f"Bearer {user_token}"}

    try:
        with TestClient(app) as client:
            # 1. Public prompt interpretation works cleanly
            interp = client.post(
                "/feed/interpret",
                json={"prompt": "Show me Indian AI startups, exclude gadgets", "limit": 10},
            )
            assert interp.status_code == 200
            interp_data = interp.json()
            assert "AI" in interp_data["filters"]["topics"]
            assert "Gadgets" in interp_data["filters"]["excluded_topics"]
            assert [item["id"] for item in interp_data["items"]] == ["s-india-ai"]

            # 2. Public vs personalized GET /feed
            anon_feed = client.get("/feed")
            assert anon_feed.status_code == 200
            assert anon_feed.json()["is_personalized"] is False

            auth_feed = client.get("/feed", headers=auth_headers)
            assert auth_feed.status_code == 200
            assert auth_feed.json()["is_personalized"] is True
            assert auth_feed.json()["applied_weights"]["prompt_relevance"] == 0.35

            # 3. Private endpoints require authentication
            assert client.post("/events", json={"story_id": "s1", "event_type": "save"}).status_code == 401
            assert client.post("/saved", json={"name": "My Edition", "story_ids": []}).status_code == 401
            assert client.delete("/preferences/history").status_code == 401

            # 4. Passive click is ignored; save is recorded
            monkeypatch.setattr(
                pers_route,
                "record_interaction",
                lambda *_a, **kw: (False, "ignored_passive_click", None)
                if kw["event_type"] == "article_opened"
                else (True, "save", "int-1"),
            )
            click_res = client.post(
                "/events",
                json={"story_id": "s1", "event_type": "article_opened"},
                headers=auth_headers,
            )
            assert click_res.status_code == 200
            assert click_res.json()["recorded"] is False

            save_ev = client.post(
                "/events",
                json={"story_id": "s1", "event_type": "save"},
                headers=auth_headers,
            )
            assert save_ev.status_code == 200
            assert save_ev.json()["recorded"] is True

            # 5. Saved editions & preferences & history reset
            monkeypatch.setattr(
                pers_route,
                "create_saved_edition",
                lambda *_a, **_kw: SavedEditionResponse(
                    id="saved-1",
                    name="India AI",
                    prompt_text="Indian AI",
                    parsed_filters=PromptFilterSchema(topics=["AI"], regions=["India"]),
                    story_ids=["s-india-ai"],
                    created_at=now,
                    updated_at=now,
                ),
            )
            saved_resp = client.post(
                "/saved",
                json={"name": "India AI", "prompt_text": "Indian AI", "story_ids": ["s-india-ai"]},
                headers=auth_headers,
            )
            assert saved_resp.status_code == 200
            assert saved_resp.json()["id"] == "saved-1"

            monkeypatch.setattr(
                pers_route,
                "update_preferences",
                lambda *_a, **_kw: UserPreferenceResponse(
                    user_id="11111111-1111-1111-1111-111111111111",
                    preferred_topics=["AI"],
                    muted_topics=["Gadgets"],
                    preferred_depth="deep",
                    personalization_enabled=False,
                    updated_at=now,
                ),
            )
            pref_resp = client.put(
                "/preferences",
                json={"personalization_enabled": False, "muted_topics": ["Gadgets"]},
                headers=auth_headers,
            )
            assert pref_resp.status_code == 200
            assert pref_resp.json()["personalization_enabled"] is False

            monkeypatch.setattr(
                pers_route,
                "reset_user_history",
                lambda *_a, **_kw: HistoryResetResponse(
                    interactions_deleted=4,
                    preferences_reset=True,
                ),
            )
            reset_resp = client.delete("/preferences/history", headers=auth_headers)
            assert reset_resp.status_code == 200
            assert reset_resp.json()["interactions_deleted"] == 4
            assert reset_resp.json()["preferences_reset"] is True
    finally:
        app.dependency_overrides.clear()
