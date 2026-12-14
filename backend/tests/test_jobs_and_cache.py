from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.testclient import TestClient

import app.api.routes.editorial as editorial_route
import app.jobs.daily_pipeline as daily_job
from app.ai.clustering import ClusteringReport
from app.ai.pipeline import PipelineBatchReport
from app.core.cache import TTLCache
from app.core.config import Settings, get_settings
from app.ingestion.service import IngestionReport
from app.main import app


def test_ttl_cache_expires_and_evicts() -> None:
    cache = TTLCache[str](ttl_seconds=60.0, max_entries=2)
    cache.set("k1", "v1")
    cache.set("k2", "v2")
    assert cache.get("k1") == "v1"
    cache.set("k3", "v3")
    assert len(cache._store) == 2
    cache.clear()
    assert cache.get("k3") is None


def test_with_retries_recovers_after_transient_error() -> None:
    attempts = {"n": 0}

    def flaky() -> str:
        attempts["n"] += 1
        if attempts["n"] < 2:
            raise RuntimeError("temporary glitch")
        return "ok"

    assert daily_job.with_retries(flaky, retries=2, delay_seconds=0.01) == "ok"
    assert attempts["n"] == 2


def test_run_daily_cycle_handles_missing_llm_key_gracefully(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        daily_job,
        "run_ingestion",
        lambda _c, max_items_per_source=20: IngestionReport(
            sources_synced=10,
            sources_processed=10,
            items_fetched=20,
            items_inserted=4,
            duplicates_skipped=16,
        ),
    )
    monkeypatch.setattr(
        daily_job,
        "run_embedding_and_clustering",
        lambda _c, _a: ClusteringReport(
            items_embedded=4,
            items_clustered=4,
            clusters_created=3,
            clusters_updated=1,
        ),
    )

    report = daily_job.run_daily_cycle(
        object(),  # type: ignore[arg-type]
        Settings(LLM_API_KEY=None),
    )
    assert report.ingestion is not None and report.ingestion.items_inserted == 4
    assert report.clustering is not None and report.clustering.clusters_created == 3
    assert report.editorial is None
    assert any("Editorial stage skipped" in err for err in report.errors)


def test_daily_job_endpoint_requires_editor_and_returns_report(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "test-secret-for-daily-job-route-32ch"
    app.dependency_overrides[get_settings] = lambda: Settings(
        SUPABASE_JWT_SECRET=secret,
        DATABASE_URL="postgresql://dummy",
    )
    monkeypatch.setattr(editorial_route, "get_db_connection", lambda _s: nullcontext(object()))
    monkeypatch.setattr(
        editorial_route,
        "run_daily_cycle",
        lambda *_a, **_kw: daily_job.DailyJobReport(
            ingestion=IngestionReport(items_fetched=10, items_inserted=2),
            clustering=ClusteringReport(items_clustered=2),
            editorial=PipelineBatchReport(stories_created=1, stories_published=0, stories_held_for_review=1),
            duration_ms=42,
            errors=[],
        ),
    )

    now = datetime.now(timezone.utc)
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
            assert client.post("/editorial/jobs/daily", json={}).status_code == 401
            resp = client.post(
                "/editorial/jobs/daily",
                json={"max_clusters": 5, "auto_publish_verified": False},
                headers={"Authorization": f"Bearer {editor_tok}"},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["items_inserted"] == 2
            assert body["stories_held_for_review"] == 1
    finally:
        app.dependency_overrides.clear()
