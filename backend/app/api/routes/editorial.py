from datetime import datetime
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from pydantic import BaseModel, Field

from app.ai.llm_adapter import LLMNotConfiguredError, get_llm_adapter
from app.ai.pipeline import (
    EditorialEntityNotFoundError,
    EditorialPolicyError,
    approve_and_publish_story,
    list_review_queue,
    record_story_correction,
    reject_story,
    run_editorial_pipeline,
)
from app.core.auth import AuthenticatedUser, require_editorial_role
from app.core.config import Settings, get_settings
from app.db.session import DatabaseNotConfiguredError, get_db_connection

router = APIRouter(prefix="/editorial", tags=["editorial"])


class PipelineRunRequest(BaseModel):
    max_clusters: int = Field(default=5, ge=1, le=20)
    auto_publish_verified: bool = False


class PipelineStoryOut(BaseModel):
    cluster_id: str
    story_id: str
    slug: str
    headline: str
    status: str
    verification_passed: bool
    hold_reasons: list[str]


class PipelineRunResponse(BaseModel):
    clusters_attempted: int
    stories_created: int
    stories_published: int
    stories_held_for_review: int
    results: list[PipelineStoryOut]
    errors: list[str]


class ReviewQueueItem(BaseModel):
    story_id: str
    slug: str
    headline: str
    primary_topic: str
    status: str
    created_at: datetime
    citation_count: int
    unverified_claims: int


class ApproveStoryRequest(BaseModel):
    publish: bool = True


class RejectStoryRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class CorrectionRequest(BaseModel):
    summary: str = Field(min_length=5, max_length=1000)
    correction_type: Literal["correction", "clarification", "retraction"] = "correction"


@router.post("/pipeline/run", response_model=PipelineRunResponse)
def trigger_editorial_pipeline(
    body: PipelineRunRequest,
    _user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> PipelineRunResponse:
    """Run Research -> Writing -> Verification -> Visual pipeline for pending clusters."""
    try:
        adapter = get_llm_adapter(settings, allow_fallback=False)
    except LLMNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    try:
        with get_db_connection(settings) as conn:
            report = run_editorial_pipeline(
                conn,
                adapter,
                max_clusters=body.max_clusters,
                auto_publish_verified=body.auto_publish_verified,
            )
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return PipelineRunResponse(
        clusters_attempted=report.clusters_attempted,
        stories_created=report.stories_created,
        stories_published=report.stories_published,
        stories_held_for_review=report.stories_held_for_review,
        results=[
            PipelineStoryOut(
                cluster_id=r.cluster_id,
                story_id=r.story_id,
                slug=r.slug,
                headline=r.headline,
                status=r.status,
                verification_passed=r.verification_passed,
                hold_reasons=r.hold_reasons,
            )
            for r in report.results
        ],
        errors=report.errors,
    )


@router.get("/review-queue", response_model=list[ReviewQueueItem])
def get_review_queue(
    limit: int = Query(default=50, ge=1, le=100),
    _user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> list[ReviewQueueItem]:
    """List pending_review and approved stories awaiting editorial action."""
    try:
        with get_db_connection(settings) as conn:
            rows = list_review_queue(conn, limit=limit)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    return [ReviewQueueItem.model_validate(row) for row in rows]


@router.post("/stories/{story_id}/approve")
def approve_story_route(
    body: ApproveStoryRequest,
    story_id: str = Path(min_length=1, max_length=120),
    user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    """Approve or publish a verified story."""
    try:
        with get_db_connection(settings) as conn:
            return approve_and_publish_story(
                conn,
                story_id=story_id,
                actor_id=user.id,
                publish=body.publish,
            )
    except EditorialEntityNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except EditorialPolicyError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/stories/{story_id}/reject")
def reject_story_route(
    body: RejectStoryRequest,
    story_id: str = Path(min_length=1, max_length=120),
    user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    """Reject a draft story or retract a published story."""
    try:
        with get_db_connection(settings) as conn:
            return reject_story(
                conn,
                story_id=story_id,
                actor_id=user.id,
                reason=body.reason,
            )
    except EditorialEntityNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/stories/{story_id}/corrections")
def add_correction_route(
    body: CorrectionRequest,
    story_id: str = Path(min_length=1, max_length=120),
    user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    """Append a public correction, clarification, or retraction to a story."""
    try:
        with get_db_connection(settings) as conn:
            return record_story_correction(
                conn,
                story_id=story_id,
                actor_id=user.id,
                summary=body.summary,
                correction_type=body.correction_type,
            )
    except EditorialEntityNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except EditorialPolicyError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
