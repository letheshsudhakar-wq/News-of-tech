from pathlib import Path
import psycopg


def get_migrations_dir() -> Path:
    """Return the canonical path to supabase/migrations in the monorepo."""
    return Path(__file__).resolve().parents[3] / "supabase" / "migrations"


def list_migration_files(migrations_dir: Path | None = None) -> list[Path]:
    """Return ordered SQL migration files."""
    target = migrations_dir or get_migrations_dir()
    if not target.exists():
        return []
    return sorted(p for p in target.iterdir() if p.is_file() and p.suffix == ".sql")


def apply_migrations(conn: psycopg.Connection, migrations_dir: Path | None = None) -> list[str]:
    """Apply pending SQL migrations idempotently and record each in schema_migrations."""
    applied: list[str] = []
    files = list_migration_files(migrations_dir)

    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS public.schema_migrations (
              filename TEXT PRIMARY KEY,
              applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            """
        )
        cur.execute("SELECT filename FROM public.schema_migrations;")
        already_applied = {row[0] for row in cur.fetchall()}

    for sql_file in files:
        if sql_file.name in already_applied:
            continue
        sql_text = sql_file.read_text(encoding="utf-8")
        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(sql_text)
                cur.execute(
                    "INSERT INTO public.schema_migrations (filename) VALUES (%s);",
                    (sql_file.name,),
                )
        applied.append(sql_file.name)

    return applied
