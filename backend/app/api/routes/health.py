from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import AuthenticatedUser, require_editorial_role
from app.core.config import Settings, get_settings
from app.core.observability import get_metrics_registry
from app.db.session import check_db_connection, get_db_connection
from app.schemas.contracts import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def get_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service operational health status."""
    return HealthResponse(
        status="ok",
        service="news-of-tech-api",
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/health/ready")
def get_readiness(settings: Settings = Depends(get_settings)) -> dict[str, object]:
    """Verify PostgreSQL readiness before serving live database traffic."""
    db_status = check_db_connection(settings)
    if not db_status.get("reachable"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=db_status,
        )
    return {
        "status": "ready",
        "database": db_status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/metrics")
def get_metrics(
    _user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    """Return operational latency, rate-limit, and editorial analytics (editorial/admin only)."""
    snapshot = get_metrics_registry().snapshot()
    editorial_counts: dict[str, int] = {}
    if settings.database_url:
        try:
            with get_db_connection(settings) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT status, COUNT(*)::int
                        FROM public.stories
                        GROUP BY status;
                        """
                    )
                    for st, count in cur.fetchall():
                        editorial_counts[str(st)] = int(count)
        except Exception:
            pass

    return {
        "metrics": snapshot,
        "editorial_story_counts": editorial_counts,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
