import json
from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.contracts import (
    EditionResponse,
    HealthResponse,
    SearchResponse,
    StoryDetailResponse,
)

client = TestClient(app)
FIXTURES_DIR = Path(__file__).resolve().parents[2] / "contracts" / "fixtures"


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    parsed = HealthResponse.model_validate(payload)
    assert parsed.status == "ok"
    assert parsed.service == "news-of-tech-api"
    assert parsed.version == "0.1.0"


def test_contract_fixtures_match_pydantic_schemas() -> None:
    fixture_models = [
        ("health.json", HealthResponse),
        ("edition.json", EditionResponse),
        ("story_detail.json", StoryDetailResponse),
        ("search.json", SearchResponse),
    ]
    for filename, model_cls in fixture_models:
        fixture_path = FIXTURES_DIR / filename
        assert fixture_path.exists(), f"Missing fixture: {fixture_path}"
        data = json.loads(fixture_path.read_text(encoding="utf-8"))
        model_cls.model_validate(data)
