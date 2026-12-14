from contextlib import nullcontext
from datetime import datetime, timezone
import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

import app.api.routes.stories as stories_route
from app.core.config import Settings, get_settings
from app.db.stories_repo import (
    StoryNotFoundError,
    fetch_edition,
    fetch_story_detail,
    search_stories,
)
from app.main import app
from app.schemas.contracts import EditionResponse, SearchResponse, StoryDetailResponse

FIXTURES_DIR = Path(__file__).resolve().parents[2] / "contracts" / "fixtures"


def _summary_row(story_id: str = "11111111-1111-1111-1111-111111111111", section: str = "lead"):
    now = datetime(2026, 12, 12, 8, 0, tzinfo=timezone.utc)
    return (
        story_id,
        "edge-runtime-spec",
        "22222222-2222-2222-2222-222222222222",
        "Open Runtime Spec Released",
        "Summary of the open runtime specification.",
        section,
        ["AI", "Hardware"],
        "AI",
        "Global",
        ["Example Silicon"],
        5,
        True,
        "published",
        now,
        now,
        "33333333-3333-3333-3333-333333333333",
        "motion_loop",
        "/posters/edge.jpg",
        "/loops/edge.mp4",
        6,
        "Diagram of edge runtime",
        "Illustrative graphic",
        True,
        "News of Tech Studio",
        "ai_generated_labeled",
        2,
        "Official Blog",
        "https://example.org/edge",
    )


class _QueuedCursor:
    def __init__(self, responses: list[tuple[str, object]]) -> None:
        self._responses = list(responses)
        self.queries: list[tuple[str, object]] = []
        self._current: object = None

    def execute(self, sql: str, params: object = None) -> None:
        self.queries.append((sql, params))
        if self._responses:
            _, self._current = self._responses.pop(0)
        else:
            self._current = []

    def fetchall(self):
        return self._current

    def fetchone(self):
        return self._current

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return None


class _FakeConn:
    def __init__(self, responses: list[tuple[str, object]]) -> None:
        self.cursor_obj = _QueuedCursor(responses)

    def cursor(self) -> _QueuedCursor:
        return self.cursor_obj


def test_repo_fetch_edition_filters_published_and_builds_sections() -> None:
    conn = _FakeConn(
        [
            ("stories", [_summary_row("s1", "lead"), _summary_row("s2", "in_depth")]),
            ("topic_counts", [("AI", 2)]),
        ]
    )
    edition = fetch_edition(conn, topic="AI")  # type: ignore[arg-type]
    assert edition.lead_story is not None
    assert edition.lead_story.id == "s1"
    assert len(edition.in_depth) == 1
    assert edition.in_depth[0].id == "s2"
    assert edition.is_fallback is False
    assert "s.status = 'published'" in conn.cursor_obj.queries[0][0]


def test_repo_fetch_story_detail_and_not_found() -> None:
    now = datetime(2026, 12, 12, 8, 0, tzinfo=timezone.utc)
    detail_row = (
        "11111111-1111-1111-1111-111111111111",
        "edge-runtime-spec",
        "22222222-2222-2222-2222-222222222222",
        "Open Runtime Spec Released",
        "Summary text.",
        "lead",
        ["AI"],
        "AI",
        "Global",
        ["Example Silicon"],
        5,
        True,
        "published",
        now,
        now,
        "33333333-3333-3333-3333-333333333333",
        "poster",
        "/posters/edge.jpg",
        None,
        None,
        "Edge diagram",
        None,
        False,
        "Publisher permitted",
        "publisher_permitted",
        ["Fact 1", "Fact 2"],
        "Why it matters text.",
        "Full explanation text.",
        [{"date": "2026-12-12", "label": "Release", "detail": "Published draft"}],
    )
    conn = _FakeConn(
        [
            ("story", detail_row),
            ("claims", [("c1", "Claim 1", "verified", False, ["cit1"])]),
            (
                "citations",
                [
                    (
                        "cit1",
                        "src1",
                        "Official Blog",
                        "Announcement",
                        "https://example.org/edge",
                        now,
                        "Excerpt",
                    )
                ],
            ),
            ("corrections", []),
            ("related", [_summary_row("s2", "editors_pick")]),
        ]
    )
    res = fetch_story_detail(conn, "edge-runtime-spec")  # type: ignore[arg-type]
    assert res.story.headline == "Open Runtime Spec Released"
    assert len(res.story.claims) == 1
    assert len(res.story.citations) == 1
    assert len(res.related_stories) == 1

    empty_conn = _FakeConn([("story", None)])
    with pytest.raises(StoryNotFoundError):
        fetch_story_detail(empty_conn, "missing-story")  # type: ignore[arg-type]


def test_repo_search_stories_uses_parameterized_queries() -> None:
    conn = _FakeConn(
        [
            ("count", (1,)),
            ("items", [_summary_row("s1", "lead")]),
        ]
    )
    res = search_stories(conn, q="runtime", topic="AI", limit=10, offset=0)  # type: ignore[arg-type]
    assert res.total == 1
    assert len(res.items) == 1
    assert res.query == "runtime"
    assert res.topic == "AI"


def test_edition_fallback_and_cached_retention(monkeypatch: pytest.MonkeyPatch) -> None:
    stories_route.clear_edition_cache()
    app.dependency_overrides[get_settings] = lambda: Settings(DATABASE_URL=None)

    try:
        with TestClient(app) as client:
            # Cold unconfigured fallback returns empty valid EditionResponse with is_fallback=True
            resp = client.get("/edition")
            assert resp.status_code == 200
            parsed = EditionResponse.model_validate(resp.json())
            assert parsed.is_fallback is True
            assert parsed.lead_story is None

            # Serve a verified edition once, then simulate DB outage -> retains last verified edition
            fixture_edition = EditionResponse.model_validate(
                json.loads((FIXTURES_DIR / "edition.json").read_text(encoding="utf-8"))
            )
            monkeypatch.setattr(stories_route, "get_db_connection", lambda _s: nullcontext(object()))
            monkeypatch.setattr(stories_route, "fetch_edition", lambda _c, topic=None: fixture_edition)

            ok_resp = client.get("/edition")
            assert ok_resp.status_code == 200
            assert ok_resp.json()["is_fallback"] is False
            assert ok_resp.json()["lead_story"]["id"] == "story-fixture-001"

            def _boom(_s):
                raise RuntimeError("DB down")

            stories_route._EDITION_TTL_CACHE.clear()
            monkeypatch.setattr(stories_route, "get_db_connection", _boom)
            retained_resp = client.get("/edition")
            assert retained_resp.status_code == 200
            assert retained_resp.json()["is_fallback"] is True
            assert retained_resp.json()["lead_story"]["id"] == "story-fixture-001"
    finally:
        stories_route.clear_edition_cache()
        app.dependency_overrides.clear()


def test_stories_and_search_routes_validation_and_responses(monkeypatch: pytest.MonkeyPatch) -> None:
    detail_fixture = StoryDetailResponse.model_validate(
        json.loads((FIXTURES_DIR / "story_detail.json").read_text(encoding="utf-8"))
    )
    search_fixture = SearchResponse.model_validate(
        json.loads((FIXTURES_DIR / "search.json").read_text(encoding="utf-8"))
    )

    app.dependency_overrides[get_settings] = lambda: Settings(DATABASE_URL="postgresql://dummy")
    monkeypatch.setattr(stories_route, "get_db_connection", lambda _s: nullcontext(object()))

    try:
        with TestClient(app) as client:
            monkeypatch.setattr(stories_route, "fetch_story_detail", lambda _c, _id: detail_fixture)
            detail_resp = client.get("/stories/story-fixture-001")
            assert detail_resp.status_code == 200
            assert detail_resp.json()["story"]["id"] == "story-fixture-001"

            def _raise_not_found(_c, _id):
                raise StoryNotFoundError("not found")

            monkeypatch.setattr(stories_route, "fetch_story_detail", _raise_not_found)
            assert client.get("/stories/does-not-exist").status_code == 404

            monkeypatch.setattr(
                stories_route,
                "search_stories",
                lambda _c, **_kw: search_fixture,
            )
            search_resp = client.get("/search?q=AI&topic=AI&limit=20&offset=0")
            assert search_resp.status_code == 200
            assert search_resp.json()["total"] == 2

            # Validation guards
            assert client.get("/search?limit=100").status_code == 422
            assert client.get("/search?offset=-1").status_code == 422
    finally:
        app.dependency_overrides.clear()
