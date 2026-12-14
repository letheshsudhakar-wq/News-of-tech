"""CLI runner for News of Tech Phase 3 editorial & personalization evaluations."""

import sys

from app.ai.llm_adapter import get_llm_adapter
from app.core.config import get_settings
from app.db.session import DatabaseNotConfiguredError, get_db_connection
from app.evals.editorial_eval import evaluate_live_published_stories
from app.evals.personalization_eval import (
    evaluate_prompt_interpreter,
    evaluate_ranking_vs_chronological,
)


def main() -> int:
    settings = get_settings()
    adapter = get_llm_adapter(settings, allow_fallback=True)

    prompt_report = evaluate_prompt_interpreter(adapter=adapter)
    print(
        f"[Prompt Eval] adapter={type(adapter).__name__} "
        f"passed={prompt_report.cases_passed}/{prompt_report.cases_total} "
        f"rate={prompt_report.pass_rate:.2%} "
        f"exclusion_acc={prompt_report.exclusion_accuracy:.2%}"
    )
    for fail in prompt_report.failures:
        print(f"  ! {fail}")

    rank_report = evaluate_ranking_vs_chronological()
    print(
        f"[Ranking Eval] ranked_rel@5={rank_report.ranked_relevant_rate_at_5:.2%} "
        f"vs chrono_rel@5={rank_report.chronological_relevant_rate_at_5:.2%} | "
        f"diversity@5={rank_report.ranked_publisher_diversity_at_5:.2%} | "
        f"excluded_leaks={rank_report.excluded_leak_count}"
    )

    editorial_ok = True
    try:
        with get_db_connection(settings) as conn:
            ed_report = evaluate_live_published_stories(conn)
        print(
            f"[Editorial Live Eval] stories={ed_report.total_stories} "
            f"source_link_cov={ed_report.source_link_coverage:.2%} "
            f"claim_support={ed_report.claim_support_rate:.2%} "
            f"disputed_published={ed_report.disputed_or_unconfirmed_published} "
            f"passes_beta={ed_report.passes_beta_targets}"
        )
        for issue in ed_report.issues:
            print(f"  ! {issue}")
        if ed_report.total_stories > 0:
            editorial_ok = ed_report.passes_beta_targets
    except DatabaseNotConfiguredError:
        print("[Editorial Live Eval] Skipped (DATABASE_URL not configured).")

    if (
        prompt_report.pass_rate < 1.0
        or not rank_report.outperforms_or_matches_chronological
        or not editorial_ok
    ):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
