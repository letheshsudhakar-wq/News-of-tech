"""CLI helper to apply pending SQL migrations from supabase/migrations/ using DATABASE_URL."""

from app.db.migrations import apply_migrations
from app.db.session import get_db_connection


def main() -> None:
    with get_db_connection() as conn:
        applied = apply_migrations(conn)
    if applied:
        print(f"Applied migrations: {', '.join(applied)}")
    else:
        print("No pending migrations.")


if __name__ == "__main__":
    main()
