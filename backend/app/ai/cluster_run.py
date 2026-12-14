"""CLI entrypoint to embed unembedded raw_items and group them into event_clusters."""

from app.ai.clustering import run_embedding_and_clustering
from app.ai.llm_adapter import get_llm_adapter
from app.core.config import get_settings
from app.db.session import get_db_connection


def main() -> None:
    settings = get_settings()
    adapter = get_llm_adapter(settings, allow_fallback=True)
    with get_db_connection(settings) as conn:
        report = run_embedding_and_clustering(conn, adapter)

    print(
        f"Provider: {type(adapter).__name__} | "
        f"embedded: {report.items_embedded}, "
        f"clustered: {report.items_clustered}, "
        f"clusters created: {report.clusters_created}, "
        f"clusters updated: {report.clusters_updated}"
    )


if __name__ == "__main__":
    main()
