from collections import deque
from threading import RLock
import time
from typing import Callable
from fastapi import Depends, HTTPException, Request, Response, status

from app.core.config import Settings, get_settings


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter."""

    def __init__(self) -> None:
        self._lock = RLock()
        self._buckets: dict[str, deque[float]] = {}

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
        now: float | None = None,
    ) -> tuple[bool, int, int]:
        """Return (allowed, remaining, retry_after_seconds)."""
        current = now if now is not None else time.monotonic()
        cutoff = current - window_seconds

        with self._lock:
            timestamps = self._buckets.get(key)
            if timestamps is None:
                timestamps = deque()
                self._buckets[key] = timestamps

            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= limit:
                retry_after = max(1, int(timestamps[0] + window_seconds - current) + 1)
                return False, 0, retry_after

            timestamps.append(current)
            remaining = max(0, limit - len(timestamps))
            return True, remaining, 0

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


_GLOBAL_RATE_LIMITER = SlidingWindowRateLimiter()


def get_rate_limiter() -> SlidingWindowRateLimiter:
    """Return shared rate limiter instance."""
    return _GLOBAL_RATE_LIMITER


def extract_client_ip(request: Request) -> str:
    """Extract client IP safely, preferring leftmost X-Forwarded-For when proxied."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_hop = forwarded.split(",")[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def rate_limit(
    bucket: str,
    *,
    max_requests: int | None = None,
    settings_limit_attr: str | None = None,
    window_seconds: int = 60,
) -> Callable[..., None]:
    """Create a FastAPI dependency enforcing per-IP sliding-window rate limits."""

    def _dependency(
        request: Request,
        response: Response,
        settings: Settings = Depends(get_settings),
    ) -> None:
        if not settings.rate_limit_enabled:
            return

        resolved_limit = max_requests
        if settings_limit_attr and hasattr(settings, settings_limit_attr):
            resolved_limit = int(getattr(settings, settings_limit_attr))
        limit = max(1, resolved_limit or 60)

        client_ip = extract_client_ip(request)
        key = f"{bucket}:{client_ip}"
        allowed, remaining, retry_after = _GLOBAL_RATE_LIMITER.check(
            key,
            limit=limit,
            window_seconds=window_seconds,
        )

        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)

        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please try again later.",
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                },
            )

    return _dependency
