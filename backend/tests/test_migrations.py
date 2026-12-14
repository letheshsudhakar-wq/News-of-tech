from contextlib import nullcontext
from pathlib import Path

from app.core.config import Settings
from app.db.migrations import apply_migrations, list_migration_files
from app.db.session import check_db_connection


class _FakeCursor:
    def __init__(self, applied_rows: list[tuple[str]]) -> None:
        self.applied_rows = applied_rows
        self.executed: list[tuple[str, tuple[object, ...] | None]] = []

    def execute(self, sql: str, params: tuple[object, ...] | None = None) -> None:
        self.executed.append((sql, params))

    def fetchall(self) -> list[tuple[str]]:
        return self.applied_rows

    def __enter__(self) -> "_FakeCursor":
        return self

    def __exit__(self, *args: object) -> None:
        return None


class _FakeConnection:
    def __init__(self, applied_rows: list[tuple[str]]) -> None:
        self.cursor_obj = _FakeCursor(applied_rows)

    def cursor(self) -> _FakeCursor:
        return self.cursor_obj

    def transaction(self) -> nullcontext:
        return nullcontext()


def test_migration_files_exist_and_cover_core_entities() -> None:
    files = list_migration_files()
    names = [f.name for f in files]
    assert names == [
        "0001_initial_schema.sql",
        "0002_rls_policies.sql",
        "0003_performance_indexes.sql",
    ]

    schema_sql = files[0].read_text(encoding="utf-8")
    assert "CREATE EXTENSION IF NOT EXISTS vector;" in schema_sql

    required_tables = [
        "public.sources",
        "public.raw_items",
        "public.event_clusters",
        "public.media_assets",
        "public.stories",
        "public.citations",
        "public.claims",
        "public.corrections",
        "public.users",
        "public.preferences",
        "public.interactions",
        "public.saved_editions",
        "public.editorial_audit_logs",
    ]
    for table in required_tables:
        assert f"CREATE TABLE IF NOT EXISTS {table}" in schema_sql

    rls_sql = files[1].read_text(encoding="utf-8")
    assert "ENABLE ROW LEVEL SECURITY" in rls_sql
    assert "status = 'published'" in rls_sql


def test_check_db_connection_without_database_url() -> None:
    settings = Settings(DATABASE_URL=None)
    result = check_db_connection(settings)
    assert result == {
        "configured": False,
        "reachable": False,
        "error": "DATABASE_URL not configured",
    }


def test_apply_migrations_skips_already_applied(tmp_path: Path) -> None:
    (tmp_path / "0001_init.sql").write_text("SELECT 1;", encoding="utf-8")
    (tmp_path / "0002_next.sql").write_text("SELECT 2;", encoding="utf-8")

    conn = _FakeConnection(applied_rows=[("0001_init.sql",)])
    applied = apply_migrations(conn, migrations_dir=tmp_path)  # type: ignore[arg-type]

    assert applied == ["0002_next.sql"]
    assert any(params == ("0002_next.sql",) for _, params in conn.cursor_obj.executed)
