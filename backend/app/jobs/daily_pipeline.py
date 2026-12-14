"""Background job runner executing ingestion -> clustering -> AI editorial pipeline."""

import argparse
from dataclasses import dataclass, field
import time
from typing import Callable, TypeVar
import psycopg

from app.ai.clustering import ClusteringReport, run_embedding_and_clustering
from app.ai.llm_adapter import LLMNotConfiguredError, get_llm_adapter
from app.ai.pipeline import PipelineBatchReport, run_editorial_pipeline
from app.core.config import Settings, get_settings
from app.db.session import get_db_connection
from app.ingestion.service import IngestionReport, run_ingestion

T = TypeVar("T")


@dataclass
class DailyJobReport:
    """Structured telemetry for one background pipeline cycle."""

    ingestion: IngestionReport | None = None
    clustering: ClusteringReport | None = None
    editorial: PipelineBatchReport | None = None
    duration_ms: int = 0
    errors: list[str] = field(default_factory=list)


def with_retries(
    fn: Callable[[], T],
    *,
    retries: int = 2,
    delay_seconds: float = 0.5,
) -> T:
    """Execute a transient-prone operation with bounded exponential backoff."""
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(delay_seconds * (2**attempt))
    assert last_exc is not None
    raise last_exc


def run_daily_cycle(
    conn: psycopg.Connection,
    settings: Settings,
    *,
    max_items_per_source: int = 20,
    max_clusters: int = 10,
    auto_publish_verified: bool = False,
) -> DailyJobReport:
    """Execute ingestion, embedding/clustering, and editorial generation gracefully."""
    started = time.monotonic()
    report = DailyJobReport()
    adapter = get_llm_adapter(settings, allow_fallback=True)

    # 1. Ingestion
    try:
        report.ingestion = with_retries(
            lambda: run_ingestion(conn, max_items_per_source=max_items_per_source),
            retries=1,
            delay_seconds=0.5,
        )
    except Exception as exc:
        report.errors.append(f"Ingestion stage failed: {type(exc).__name__}: {exc}")

    # 2. Embedding & semantic clustering
    try:
        report.clustering = with_retries(
            lambda: run_embedding_and_clustering(conn, adapter),
            retries=1,
            delay_seconds=0.5,
        )
    except Exception as exc:
        report.errors.append(f"Clustering stage failed: {type(exc).__name__}: {exc}")

    # 3. AI Editorial generation (requires live LLM key; skips gracefully if unconfigured)
    try:
        live_adapter = get_llm_adapter(settings, allow_fallback=False)
        report.editorial = run_editorial_pipeline(
            conn,
            live_adapter,
            max_clusters=max_clusters,
            auto_publish_verified=auto_publish_verified,
        )
    except LLMNotConfiguredError as exc:
        report.errors.append(f"Editorial stage skipped: {exc}")
    except Exception as exc:
        report.errors.append(f"Editorial stage failed: {type(exc).__name__}: {exc}")

    report.duration_ms = int((time.monotonic() - started) * 1000)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Run News of Tech background daily cycle.")
    parser.add_argument("--max-clusters", type=int, default=10)
    parser.add_argument("--auto-publish-verified", action="store_true")
    args = parser.parse_args()

    settings = get_settings()
    with get_db_connection(settings) as conn:
        report = run_daily_cycle(
            conn,
            settings,
            max_clusters=args.max_clusters,
            auto_publish_verified=args.auto_publish_verified,
        )

    print(f"Daily cycle finished in {report.duration_ms}ms")
    if report.ingestion:
        print(
            f"  Ingestion: fetched={report.ingestion.items_fetched}, "
            f"inserted={report.ingestion.items_inserted}, "
            f"dupes={report.ingestion.duplicates_skipped}"
        )
    if report.clustering:
        print(
            f"  Clustering: embedded={report.clustering.items_embedded}, "
            f"clustered={report.clustering.items_clustered}, "
            f"created={report.clustering.clusters_created}"
        )
    if report.editorial:
        print(
            f"  Editorial: created={report.editorial.stories_created}, "
            f"published={report.editorial.stories_published}, "
            f"held={report.editorial.stories_held_for_review}"
        )
    for err in report.errors:
        print(f"  ! {err}")


if __name__ == "__main__":
    main()
