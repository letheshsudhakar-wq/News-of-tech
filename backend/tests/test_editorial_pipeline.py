from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.testclient import TestClient

import app.api.routes.editorial as editorial_route
from app.ai.agents.research_agent import (
    CorroboratedFact,
    ResearchBrief,
    SourceEvidenceItem,
    _LLMResearchOutput,
    run_research_agent,
)
from app.ai.agents.verification_agent import run_verification_agent
from app.ai.agents.visual_agent import run_visual_agent
from app.ai.agents.writing_agent import (
    DraftClaim,
    DraftTimelineEvent,
    StoryDraft,
    run_writing_agent,
)
from app.ai.llm_adapter import EMBEDDING_DIMENSIONS, LLMAdapter, LLMError
from app.ai.pipeline import (
    EditorialPolicyError,
    PipelineBatchReport,
    PipelineStoryResult,
    process_cluster_through_pipeline,
    run_editorial_pipeline,
)
from app.core.config import Settings, get_settings
from app.main import app


class _StubLLMAdapter(LLMAdapter):
    def __init__(self, responses: list[object] | None = None, *, fail: bool = False) -> None:
        self.responses = list(responses or [])
        self.fail = fail
        self.calls: list[tuple[str, str]] = []

    def generate_structured(self, *, system_prompt, user_prompt, response_model, temperature=0.2):
        self.calls.append((system_prompt, user_prompt))
        if self.fail:
            raise LLMError("Simulated AI outage")
        return self.responses.pop(0)

    def embed_texts(self, texts, *, dimensions=EMBEDDING_DIMENSIONS):
        return [[0.1] * dimensions for _ in texts]


def _sample_evidence() -> list[SourceEvidenceItem]:
    return [
        SourceEvidenceItem(
            raw_item_id="raw-1",
            source_id="src-1",
            publisher="OpenAI News",
            title="Open Runtime Spec Published with 40% Lower Latency",
            canonical_url="https://example.org/open-runtime-spec",
            published_at="2026-12-14T08:00:00+00:00",
            permitted_excerpt="Benchmarks show 40% lower latency across mobile NPUs in 2026.",
        )
    ]


def _verified_draft() -> StoryDraft:
    return StoryDraft(
        headline="Open Runtime Spec Cuts Mobile NPU Latency by 40%",
        summary="Maintainers released an open runtime specification showing 40% lower latency in 2026 tests.",
        key_facts=[
            "The runtime specification targets mobile NPUs.",
            "Reported benchmarks measured 40% lower latency in 2026.",
        ],
        why_it_matters="Lower inference latency enables offline multimodal features.",
        explanation="By standardizing tensor descriptors, app developers avoid vendor-specific SDKs.",
        timeline=[
            DraftTimelineEvent(
                date="2026-12-14",
                label="Spec released",
                detail="Public draft published for runtime maintainers.",
            )
        ],
        claims=[
            DraftClaim(
                statement="Benchmarks reported 40% lower latency across mobile NPUs in 2026.",
                is_analysis=False,
                citation_item_ids=["raw-1"],
            ),
            DraftClaim(
                statement="Standardized tensor layouts could accelerate cross-platform adoption.",
                is_analysis=True,
                citation_item_ids=["raw-1"],
            ),
        ],
        topic_tags=["AI", "Hardware"],
        primary_topic="AI",
        region="Global",
        companies=["Example Silicon"],
        section="lead",
        read_time_minutes=4,
    )


def test_research_and_writing_agents_strip_hallucinated_citations() -> None:
    evidence = _sample_evidence()
    adapter = _StubLLMAdapter(
        responses=[
            _LLMResearchOutput(
                corroborated_facts=[
                    CorroboratedFact(
                        fact="Benchmarks measured 40% lower latency in 2026.",
                        citation_item_ids=["raw-1", "hallucinated-id"],
                    )
                ],
                entities_mentioned=["Example Silicon"],
            ),
            _verified_draft(),
        ]
    )

    brief = run_research_agent(
        cluster_id="cluster-1",
        canonical_title="Open Runtime Spec",
        source_items=evidence,
        adapter=adapter,
    )
    assert brief.corroborated_facts[0].citation_item_ids == ["raw-1"]
    assert "<UNTRUSTED_SOURCE_DATA" in adapter.calls[0][1]

    draft = run_writing_agent(research=brief, source_items=evidence, adapter=adapter)
    assert draft.claims[0].citation_item_ids == ["raw-1"]


def test_verification_agent_passes_grounded_and_holds_unverified_stories() -> None:
    evidence = _sample_evidence()
    clean_brief = ResearchBrief(
        cluster_id="cluster-1",
        canonical_title="Open Runtime Spec",
        corroborated_facts=[
            CorroboratedFact(
                fact="Benchmarks measured 40% lower latency in 2026.",
                citation_item_ids=["raw-1"],
            )
        ],
    )

    ok_decision = run_verification_agent(
        draft=_verified_draft(),
        research=clean_brief,
        source_items=evidence,
    )
    assert ok_decision.passed is True
    assert ok_decision.recommended_status == "approved"
    assert ok_decision.hold_reasons == []

    # Case 1: ungrounded number (99%) -> held as disputed / pending_review
    bad_number_draft = _verified_draft().model_copy(
        update={
            "claims": [
                DraftClaim(
                    statement="Benchmarks reported 99% lower latency.",
                    is_analysis=False,
                    citation_item_ids=["raw-1"],
                )
            ]
        }
    )
    num_decision = run_verification_agent(
        draft=bad_number_draft,
        research=clean_brief,
        source_items=evidence,
    )
    assert num_decision.passed is False
    assert num_decision.recommended_status == "pending_review"
    assert num_decision.claim_results[0].verification_status == "disputed"

    # Case 2: rumor wording -> held as unconfirmed
    rumor_draft = _verified_draft().model_copy(
        update={
            "claims": [
                DraftClaim(
                    statement="An unconfirmed rumor suggests the spec will ship next month.",
                    is_analysis=False,
                    citation_item_ids=["raw-1"],
                )
            ]
        }
    )
    rumor_decision = run_verification_agent(
        draft=rumor_draft,
        research=clean_brief,
        source_items=evidence,
    )
    assert rumor_decision.passed is False
    assert rumor_decision.claim_results[0].verification_status == "unconfirmed"

    # Case 3: missing citation on factual claim -> held as pending_review
    uncited_draft = _verified_draft().model_copy(
        update={
            "claims": [
                DraftClaim(
                    statement="The consortium includes twelve chipmakers.",
                    is_analysis=False,
                    citation_item_ids=[],
                )
            ]
        }
    )
    uncited_decision = run_verification_agent(
        draft=uncited_draft,
        research=clean_brief,
        source_items=evidence,
    )
    assert uncited_decision.passed is False
    assert uncited_decision.claim_results[0].verification_status == "pending_review"


def test_visual_agent_labels_generated_graphics_explicitly() -> None:
    asset = run_visual_agent(_verified_draft())
    assert asset.is_generated is True
    assert asset.license_status == "ai_generated_labeled"
    assert asset.poster_url == "/images/hero-ai-v2.jpg"
    assert "Labeled" in asset.provenance


class _PipelineFakeCursor:
    def __init__(self, evidence_rows: list[tuple[object, ...]]) -> None:
        self.evidence_rows = evidence_rows
        self.executed: list[tuple[str, object]] = []
        self._id_counter = 0
        self._last_result: object = None

    def execute(self, sql: str, params: object = None) -> None:
        self.executed.append((sql, params))
        if "SELECT canonical_title FROM public.event_clusters" in sql:
            self._last_result = ("Open Runtime Spec",)
        elif "FROM public.raw_items r" in sql:
            self._last_result = self.evidence_rows
        elif "RETURNING id::text" in sql:
            self._id_counter += 1
            self._last_result = (f"00000000-0000-0000-0000-00000000000{self._id_counter}",)
        elif "SELECT ec.id::text" in sql:
            self._last_result = [("11111111-1111-1111-1111-111111111111",)]
        else:
            self._last_result = []

    def fetchone(self):
        return self._last_result

    def fetchall(self):
        return self._last_result

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return None


class _PipelineFakeConn:
    def __init__(self, evidence_rows: list[tuple[object, ...]]) -> None:
        self.cursor_obj = _PipelineFakeCursor(evidence_rows)

    def cursor(self) -> _PipelineFakeCursor:
        return self.cursor_obj

    def transaction(self):
        return nullcontext()


def test_pipeline_publishes_verified_and_holds_unverified_and_handles_llm_outage() -> None:
    evidence_rows = [
        (
            "raw-1",
            "src-1",
            "OpenAI News",
            "Open Runtime Spec Published with 40% Lower Latency",
            "https://example.org/open-runtime-spec",
            datetime(2026, 12, 14, 8, 0, tzinfo=timezone.utc),
            "Benchmarks show 40% lower latency across mobile NPUs in 2026.",
        )
    ]

    # 1. Verified story with auto_publish_verified=True -> published
    ok_adapter = _StubLLMAdapter(
        responses=[
            _LLMResearchOutput(
                corroborated_facts=[
                    CorroboratedFact(
                        fact="Benchmarks show 40% lower latency across mobile NPUs in 2026.",
                        citation_item_ids=["raw-1"],
                    )
                ]
            ),
            _verified_draft(),
        ]
    )
    ok_res = process_cluster_through_pipeline(
        _PipelineFakeConn(evidence_rows),  # type: ignore[arg-type]
        cluster_id="11111111-1111-1111-1111-111111111111",
        adapter=ok_adapter,
        auto_publish_verified=True,
    )
    assert ok_res.status == "published"
    assert ok_res.verification_passed is True

    # 2. Unverified story even with auto_publish_verified=True -> strictly held at pending_review
    bad_draft = _verified_draft().model_copy(
        update={
            "claims": [
                DraftClaim(
                    statement="Unconfirmed rumor says latency fell 99%.",
                    is_analysis=False,
                    citation_item_ids=[],
                )
            ]
        }
    )
    held_adapter = _StubLLMAdapter(
        responses=[
            _LLMResearchOutput(corroborated_facts=[]),
            bad_draft,
        ]
    )
    held_res = process_cluster_through_pipeline(
        _PipelineFakeConn(evidence_rows),  # type: ignore[arg-type]
        cluster_id="11111111-1111-1111-1111-111111111111",
        adapter=held_adapter,
        auto_publish_verified=True,
    )
    assert held_res.status == "pending_review"
    assert held_res.verification_passed is False
    assert len(held_res.hold_reasons) >= 1

    # 3. LLM outage -> fails gracefully in batch report without crashing
    failing_adapter = _StubLLMAdapter(fail=True)
    batch = run_editorial_pipeline(
        _PipelineFakeConn(evidence_rows),  # type: ignore[arg-type]
        failing_adapter,
        max_clusters=1,
    )
    assert batch.clusters_attempted == 1
    assert batch.stories_created == 0
    assert len(batch.errors) == 1


def test_editorial_routes_rbac_and_actions(monkeypatch: pytest.MonkeyPatch) -> None:
    secret = "test-secret-for-editorial-routes-32ch"
    app.dependency_overrides[get_settings] = lambda: Settings(
        SUPABASE_JWT_SECRET=secret,
        LLM_API_KEY="dummy-key",
        DATABASE_URL="postgresql://dummy",
    )
    monkeypatch.setattr(editorial_route, "get_db_connection", lambda _s: nullcontext(object()))

    now = datetime.now(timezone.utc)
    reader_tok = jwt.encode(
        {
            "sub": "u-reader",
            "aud": "authenticated",
            "role": "authenticated",
            "app_metadata": {"role": "reader"},
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        secret,
        algorithm="HS256",
    )
    editor_tok = jwt.encode(
        {
            "sub": "u-editor",
            "aud": "authenticated",
            "role": "authenticated",
            "app_metadata": {"role": "editor"},
            "exp": int((now + timedelta(minutes=10)).timestamp()),
        },
        secret,
        algorithm="HS256",
    )

    try:
        with TestClient(app) as client:
            assert client.get("/editorial/review-queue").status_code == 401
            assert (
                client.get(
                    "/editorial/review-queue",
                    headers={"Authorization": f"Bearer {reader_tok}"},
                ).status_code
                == 403
            )

            monkeypatch.setattr(
                editorial_route,
                "run_editorial_pipeline",
                lambda *_a, **_kw: PipelineBatchReport(
                    clusters_attempted=1,
                    stories_created=1,
                    stories_published=0,
                    stories_held_for_review=1,
                    results=[
                        PipelineStoryResult(
                            cluster_id="c1",
                            story_id="s1",
                            slug="slug-1",
                            headline="Held Story",
                            status="pending_review",
                            verification_passed=False,
                            hold_reasons=["Missing citation"],
                        )
                    ],
                ),
            )
            run_resp = client.post(
                "/editorial/pipeline/run",
                json={"max_clusters": 1, "auto_publish_verified": False},
                headers={"Authorization": f"Bearer {editor_tok}"},
            )
            assert run_resp.status_code == 200
            assert run_resp.json()["stories_held_for_review"] == 1

            def _zero_cits(*_a, **_kw):
                raise EditorialPolicyError("Cannot publish with zero citations")

            monkeypatch.setattr(editorial_route, "approve_and_publish_story", _zero_cits)
            bad_approve = client.post(
                "/editorial/stories/s1/approve",
                json={"publish": True},
                headers={"Authorization": f"Bearer {editor_tok}"},
            )
            assert bad_approve.status_code == 422

            monkeypatch.setattr(
                editorial_route,
                "record_story_correction",
                lambda *_a, **_kw: {
                    "id": "corr-1",
                    "story_id": "s1",
                    "summary": "Updated benchmark figure.",
                    "correction_type": "correction",
                    "corrected_at": now.isoformat(),
                    "version": 1,
                },
            )
            corr_resp = client.post(
                "/editorial/stories/s1/corrections",
                json={"summary": "Updated benchmark figure.", "correction_type": "correction"},
                headers={"Authorization": f"Bearer {editor_tok}"},
            )
            assert corr_resp.status_code == 200
            assert corr_resp.json()["version"] == 1
    finally:
        app.dependency_overrides.clear()
