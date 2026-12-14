from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.observability import get_metrics_registry
from app.core.rate_limit import get_rate_limiter
from app.main import app


def test_security_headers_and_request_id() -> None:
    get_metrics_registry().reset()
    app.dependency_overrides[get_settings] = lambda: Settings(APP_ENV="development")
    try:
        with TestClient(app) as client:
            resp = client.get("/health", headers={"X-Request-ID": "req-smoke-001"})
            assert resp.status_code == 200
            assert resp.headers["X-Request-ID"] == "req-smoke-001"
            assert resp.headers["X-Content-Type-Options"] == "nosniff"
            assert resp.headers["X-Frame-Options"] == "DENY"
            assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
            assert "camera=()" in resp.headers["Permissions-Policy"]
            assert "Strict-Transport-Security" not in resp.headers

        # Production environment enables HSTS
        app.dependency_overrides[get_settings] = lambda: Settings(APP_ENV="production")
        with TestClient(app) as prod_client:
            prod_resp = prod_client.get("/health")
            assert "Strict-Transport-Security" in prod_resp.headers
    finally:
        app.dependency_overrides.clear()


def test_rate_limiter_enforces_429_on_interpret_endpoint() -> None:
    get_rate_limiter().reset()
    app.dependency_overrides[get_settings] = lambda: Settings(
        DATABASE_URL=None,
        LLM_API_KEY=None,
        RATE_LIMIT_ENABLED=True,
        RATE_LIMIT_INTERPRET_PER_MIN=2,
    )
    try:
        with TestClient(app) as client:
            r1 = client.post("/feed/interpret", json={"prompt": "AI news"})
            assert r1.status_code == 200
            assert r1.headers["X-RateLimit-Limit"] == "2"
            assert r1.headers["X-RateLimit-Remaining"] == "1"

            r2 = client.post("/feed/interpret", json={"prompt": "Space news"})
            assert r2.status_code == 200
            assert r2.headers["X-RateLimit-Remaining"] == "0"

            r3 = client.post("/feed/interpret", json={"prompt": "EV news"})
            assert r3.status_code == 429
            assert "Retry-After" in r3.headers
    finally:
        get_rate_limiter().reset()
        app.dependency_overrides.clear()


def test_readiness_and_metrics_rbac() -> None:
    get_metrics_registry().reset()
    secret = "test-secret-for-metrics-and-ready-32ch"
    app.dependency_overrides[get_settings] = lambda: Settings(
        SUPABASE_JWT_SECRET=secret,
        DATABASE_URL=None,
    )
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
            # Readiness returns 503 when DATABASE_URL is not configured
            assert client.get("/health/ready").status_code == 503

            # Metrics requires editorial/admin role
            assert client.get("/metrics").status_code == 401
            assert (
                client.get("/metrics", headers={"Authorization": f"Bearer {reader_tok}"}).status_code
                == 403
            )

            metrics_resp = client.get(
                "/metrics",
                headers={"Authorization": f"Bearer {editor_tok}"},
            )
            assert metrics_resp.status_code == 200
            data = metrics_resp.json()
            assert data["metrics"]["requests_total"] >= 3
            assert "routes" in data["metrics"]
    finally:
        app.dependency_overrides.clear()
