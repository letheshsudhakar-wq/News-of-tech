from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.auth import AuthenticatedUser, require_editorial_role
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit
from app.db.session import DatabaseNotConfiguredError, get_db_connection
from app.ingestion.registry import PERMITTED_SOURCES
from app.ingestion.service import run_ingestion

router = APIRouter(tags=["ingestion"])


class PermittedSourceOut(BaseModel):
    """Public metadata for an approved news source."""

    name: str
    domain: str
    feed_url: str
    source_type: str
    license_terms: str
    quality_score: float


class IngestionRunResponse(BaseModel):
    """Summary returned by POST /ingestion/run."""

    sources_synced: int
    sources_processed: int
    items_fetched: int
    items_inserted: int
    duplicates_skipped: int
    errors: list[str]


@router.get("/sources", response_model=list[PermittedSourceOut])
def list_permitted_sources(
    settings: Settings = Depends(get_settings),
) -> list[PermittedSourceOut]:
    """List active permitted news sources from the database or seed registry."""
    if settings.database_url:
        try:
            with get_db_connection(settings) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT name, domain, feed_url, source_type, license_terms, quality_score::float
                        FROM public.sources
                        WHERE is_active = TRUE
                        ORDER BY quality_score DESC, name ASC;
                        """
                    )
                    rows = cur.fetchall()
            if rows:
                return [
                    PermittedSourceOut(
                        name=r[0],
                        domain=r[1],
                        feed_url=r[2],
                        source_type=r[3],
                        license_terms=r[4],
                        quality_score=float(r[5]),
                    )
                    for r in rows
                ]
        except Exception:
            pass

    return [
        PermittedSourceOut(
            name=s.name,
            domain=s.domain,
            feed_url=s.feed_url,
            source_type=s.source_type,
            license_terms=s.license_terms,
            quality_score=s.quality_score,
        )
        for s in PERMITTED_SOURCES
    ]


@router.post("/ingestion/run", response_model=IngestionRunResponse)
def trigger_ingestion(
    _rate: None = Depends(rate_limit("ingestion", max_requests=10)),
    _user: AuthenticatedUser = Depends(require_editorial_role),
    settings: Settings = Depends(get_settings),
) -> IngestionRunResponse:
    """Trigger permitted source ingestion (editorial/admin role required)."""
    try:
        with get_db_connection(settings) as conn:
            report = run_ingestion(conn)
    except DatabaseNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return IngestionRunResponse(
        sources_synced=report.sources_synced,
        sources_processed=report.sources_processed,
        items_fetched=report.items_fetched,
        items_inserted=report.items_inserted,
        duplicates_skipped=report.duplicates_skipped,
        errors=report.errors,
    )
