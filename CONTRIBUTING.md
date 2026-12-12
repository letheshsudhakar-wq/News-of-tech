# Contributing & Team Workflow — News of Tech

This repository is shared by a two-member team working concurrently on the **News of Tech** MVP.

## Team Ownership Boundaries

| Member | Workload | Owned Paths & Responsibilities |
|---|---|---|
| **Member 1** | ~35% | `frontend/app/**`, `frontend/components/**`, `frontend/styles/**`, visual assets — UI/UX design system, editorial homepage, navigation, hover-to-play motion components, Quick/Deep Read views, AI News Desk UI, My Feed & Saved UI, frontend usability testing. |
| **Member 2** | ~65% | `backend/**`, `supabase/**`, `contracts/**`, `frontend/lib/api/**`, `.github/**`, `docs/**` — architecture, database/migrations, auth, ingestion & deduplication, AI pipeline, verification, recommendations, prompt interpretation, API integration, security, tests, deployment. |

### Golden Rules

1. **Never overwrite or redesign Member 1's UI.** During API integration, preserve Member 1's typography, colors, spacing, layouts, components, and animations.
2. **Coordinate shared files before editing** (`README.md`, `TASKS.md`, `CONTRIBUTING.md`, `.env.example`, `frontend/package.json`, `contracts/**`).
3. **Member 1 builds independently using `contracts/`** — use `contracts/types.ts` and `contracts/fixtures/*.json` via `frontend/lib/api/` until live endpoints are ready.

## Git Branching Strategy

- `main` — Stable, reviewed production-ready code only. Never push unreviewed changes directly to `main`.
- `develop` — Shared integration branch. All feature branches merge here via Pull Request.
- `feature/member1-ui` — Member 1's frontend feature work.
- `feature/member2-core` — Member 2's backend, database, AI, and API integration work.

### Safety Rules

- **Never force-push** (`git push --force`) to `main` or `develop`.
- **Never delete teammate changes** without explicit coordination.
- Rebase or merge `develop` cleanly into your feature branch and verify tests before opening a PR.

## Verification Before Opening a PR

- Backend: `cd backend && pytest` passes.
- Frontend: `cd frontend && npx tsc --noEmit && npm run build` passes.
- No `.env` files, secrets, or API keys are staged.
