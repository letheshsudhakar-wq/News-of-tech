"""CLI entrypoint to run the AI editorial pipeline over pending event_clusters."""

import argparse

from app.ai.llm_adapter import LLMNotConfiguredError, get_llm_adapter
from app.ai.pipeline import run_editorial_pipeline
from app.core.config import get_settings
from app.db.session import get_db_connection


def main() -> None:
    parser = argparse.ArgumentParser(description="Run News of Tech AI editorial pipeline.")
    parser.add_argument("--max-clusters", type=int, default=5)
    parser.add_argument("--auto-publish-verified", action="store_true")
    parser.add_argument("--delay-seconds", type=float, default=2.5)
    args = parser.parse_args()

    settings = get_settings()
    try:
        adapter = get_llm_adapter(settings, allow_fallback=False)
    except LLMNotConfiguredError as exc:
        print(f"Cannot run editorial pipeline: {exc}")
        return

    with get_db_connection(settings) as conn:
        report = run_editorial_pipeline(
            conn,
            adapter,
            max_clusters=args.max_clusters,
            auto_publish_verified=args.auto_publish_verified,
            delay_seconds=args.delay_seconds,
        )

    print(
        f"Clusters attempted: {report.clusters_attempted}, "
        f"created: {report.stories_created}, "
        f"published: {report.stories_published}, "
        f"held for review: {report.stories_held_for_review}"
    )
    for res in report.results:
        print(f"  - [{res.status}] {res.headline} (passed={res.verification_passed})")
    for err in report.errors:
        print(f"  ! {err}")


if __name__ == "__main__":
    main()
