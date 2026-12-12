"""CLI entrypoint to sync permitted sources and ingest RSS/Atom feeds."""

from app.db.session import get_db_connection
from app.ingestion.service import run_ingestion


def main() -> None:
    with get_db_connection() as conn:
        report = run_ingestion(conn)

    print(
        f"Sources synced: {report.sources_synced}, "
        f"processed: {report.sources_processed}, "
        f"fetched: {report.items_fetched}, "
        f"inserted: {report.items_inserted}, "
        f"duplicates skipped: {report.duplicates_skipped}"
    )
    if report.errors:
        print("Errors:")
        for err in report.errors:
            print(f"  - {err}")


if __name__ == "__main__":
    main()
