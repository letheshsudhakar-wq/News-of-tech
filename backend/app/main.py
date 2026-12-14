import json
import logging
import re
import time
import uuid
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.auth import router as auth_router
from app.api.routes.editorial import router as editorial_router
from app.api.routes.health import router as health_router
from app.api.routes.ingestion import router as ingestion_router
from app.api.routes.personalization import router as personalization_router
from app.api.routes.stories import router as stories_router
from app.core.config import get_settings
from app.core.observability import get_metrics_registry

_ACCESS_LOGGER = logging.getLogger("news_of_tech.access")
_SAFE_REQ_ID_RE = re.compile(r"^[A-Za-z0-9._-]{4,64}$")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Backend API for News of Tech (The Living Newspaper).",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @application.middleware("http")
    async def security_and_observability_middleware(request: Request, call_next):
        started = time.perf_counter()
        incoming_id = request.headers.get("x-request-id", "").strip()
        request_id = (
            incoming_id
            if _SAFE_REQ_ID_RE.match(incoming_id)
            else uuid.uuid4().hex
        )

        response = await call_next(request)
        latency_ms = round((time.perf_counter() - started) * 1000.0, 2)

        route_obj = request.scope.get("route")
        route_path = getattr(route_obj, "path", request.url.path)
        route_key = f"{request.method} {route_path}"
        get_metrics_registry().record_request(route_key, response.status_code, latency_ms)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        settings_provider = application.dependency_overrides.get(get_settings, get_settings)
        current_settings = settings_provider()
        if current_settings.app_env.lower() == "production":
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains"
            )

        _ACCESS_LOGGER.info(
            json.dumps(
                {
                    "request_id": request_id,
                    "method": request.method,
                    "path": route_path,
                    "status": response.status_code,
                    "latency_ms": latency_ms,
                }
            )
        )
        return response

    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(editorial_router)
    application.include_router(ingestion_router)
    application.include_router(personalization_router)
    application.include_router(stories_router)
    return application


app = create_app()
