from contextlib import contextmanager
from typing import Iterator
import psycopg

from app.core.config import Settings, get_settings


class DatabaseNotConfiguredError(RuntimeError):
    """Raised when DATABASE_URL is missing in the current environment."""


@contextmanager
def get_db_connection(settings: Settings | None = None) -> Iterator[psycopg.Connection]:
    """Open a PostgreSQL connection using DATABASE_URL."""
    resolved = settings or get_settings()
    if not resolved.database_url:
        raise DatabaseNotConfiguredError("DATABASE_URL is not configured.")

    with psycopg.connect(resolved.database_url) as conn:
        yield conn


def check_db_connection(settings: Settings | None = None) -> dict[str, object]:
    """Safely probe database connectivity without exposing credentials."""
    resolved = settings or get_settings()
    if not resolved.database_url:
        return {"configured": False, "reachable": False, "error": "DATABASE_URL not configured"}

    try:
        with psycopg.connect(resolved.database_url, connect_timeout=3) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1;")
                cur.fetchone()
        return {"configured": True, "reachable": True, "error": None}
    except Exception:
        return {"configured": True, "reachable": False, "error": "Database connection failed"}
