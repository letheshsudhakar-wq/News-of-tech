from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.testclient import TestClient

from app.core.auth import get_optional_user
from app.core.config import Settings, get_settings
from app.main import app

TEST_JWT_SECRET = "test-only-super-secret-signing-key-32-chars"


def _make_token(
    *,
    sub: str = "11111111-1111-1111-1111-111111111111",
    email: str = "reader@example.org",
    app_role: str = "reader",
    audience: str = "authenticated",
    expires_delta: timedelta = timedelta(minutes=15),
    secret: str = TEST_JWT_SECRET,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "email": email,
        "aud": audience,
        "role": "authenticated",
        "app_metadata": {"role": app_role},
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture
def auth_client() -> TestClient:
    test_settings = Settings(
        SUPABASE_JWT_SECRET=TEST_JWT_SECRET,
        SUPABASE_JWT_AUDIENCE="authenticated",
    )
    app.dependency_overrides[get_settings] = lambda: test_settings
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_auth_me_requires_token(auth_client: TestClient) -> None:
    response = auth_client.get("/auth/me")
    assert response.status_code == 401


def test_auth_me_rejects_expired_token(auth_client: TestClient) -> None:
    expired = _make_token(expires_delta=timedelta(minutes=-5))
    response = auth_client.get("/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401


def test_auth_me_rejects_wrong_secret(auth_client: TestClient) -> None:
    forged = _make_token(secret="wrong-secret-key-at-least-32-characters")
    response = auth_client.get("/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert response.status_code == 401


def test_auth_me_rejects_wrong_audience(auth_client: TestClient) -> None:
    wrong_aud = _make_token(audience="anon")
    response = auth_client.get("/auth/me", headers={"Authorization": f"Bearer {wrong_aud}"})
    assert response.status_code == 401


def test_auth_me_accepts_valid_reader_token_and_blocks_editorial(auth_client: TestClient) -> None:
    token = _make_token(app_role="reader")
    me_resp = auth_client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    body = me_resp.json()
    assert body["id"] == "11111111-1111-1111-1111-111111111111"
    assert body["email"] == "reader@example.org"
    assert body["app_role"] == "reader"

    ed_resp = auth_client.get("/auth/editorial-check", headers={"Authorization": f"Bearer {token}"})
    assert ed_resp.status_code == 403


def test_editorial_check_allows_editor_role(auth_client: TestClient) -> None:
    token = _make_token(app_role="editor")
    resp = auth_client.get("/auth/editorial-check", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json() == {
        "ok": True,
        "user_id": "11111111-1111-1111-1111-111111111111",
        "app_role": "editor",
    }


def test_optional_user_allows_anonymous_and_rejects_invalid_bearer() -> None:
    test_settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
    assert get_optional_user(credentials=None, settings=test_settings) is None

    bad_creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="not.a.jwt")
    with pytest.raises(HTTPException) as exc_info:
        get_optional_user(credentials=bad_creds, settings=test_settings)
    assert exc_info.value.status_code == 401
