# News of Tech — Development Task Tracker

Legend: `pending` | `in_progress` | `blocked` | `done`

---

## Phase 1 — Foundation and Core Product

| Milestone | Task | Owner | Status | Dependencies | Acceptance Criteria |
|---|---|---|---|---|---|
| P1-M1 | Repository inspection, monorepo scaffold, Git branches (`main`/`develop`), FastAPI + Next.js skeletons, `contracts/` types & mock fixtures, `TASKS.md`, `CONTRIBUTING.md`, `.env.example` | Member 2 | done | GitHub remote URL | Monorepo exists on `develop`; `GET /health` passes `pytest`; `contracts/` defines `/health`, `/edition`, `/stories/{id}`, `/search` types & fixtures; `frontend` passes `tsc --noEmit` and `npm run build` with minimal UI canvas for Member 1. |
| P1-M2 | Supabase PostgreSQL + `pgvector` schema migrations (sources, raw_items, event_clusters, stories, claims, citations, media_assets, users, preferences, interactions, saved_editions, corrections) & auth foundation | Member 2 | in_progress | P1-M1, Supabase URL/keys | Migrations execute cleanly; schema includes rights/provenance & correction fields; Supabase Auth verification middleware tested. *(SQL migrations + Auth middleware + unit tests done; live DB execution pending `DATABASE_URL`)* |
| P1-M3 | Permitted source registry, RSS/API ingestion pipeline, metadata normalization, canonical URLs & hash/embedding deduplication | Member 2 | pending | P1-M2, initial 10 permitted sources | Ingestion collects permitted items without paywall bypass; canonical URLs & duplicate detection prevent duplicate raw items; unit/integration tests pass. |
| P1-M4 | Core Phase 1 APIs (`GET /edition`, `GET /stories/{id}`, `GET /search`) backed by PostgreSQL + `frontend/lib/api` integration ready | Member 2 | pending | P1-M2, P1-M3 | All Phase 1 APIs match `contracts/` schemas, validate inputs, handle empty/fallback states, and pass automated tests. |
| P1-M5 | Editorial design system, homepage layout, navigation, responsive grid, hover-to-play component, Story Detail, AI News Desk & My Feed UI (against mock fixtures) | Member 1 | pending | P1-M1 | Warm ivory/ink black/restrained blue design matches blueprint; poster-first hover/tap-to-play respects `prefers-reduced-motion`; builds cleanly. |

---

## Phase 2 — AI Intelligence and Living Newspaper

| Milestone | Task | Owner | Status | Dependencies | Acceptance Criteria |
|---|---|---|---|---|---|
| P2-M1 | Provider-independent LLM adapter + semantic event clustering | Member 2 | pending | Phase 1 complete, LLM key | Adapter supports Gemini + fallback provider; untrusted source text isolated; semantic clustering groups related coverage. |
| P2-M2 | Editorial agent pipeline: Research, Writing, Verification, Visual agents + editorial approval & publishing service | Member 2 | pending | P2-M1 | Complete source-backed story passes pipeline; unverified/disputed claims held for review; generated visuals labeled; corrections supported. |
| P2-M3 | Prompt-to-filter interpreter (`POST /feed/interpret`), personalized feed & baseline ranking (`GET /feed`), interaction tracking (`POST /events`), saved editions (`POST /saved`), history reset (`DELETE /preferences/history`) | Member 2 | pending | P2-M2 | Prompt filters validate schema; ranking uses 35/25/20/10/10 baseline weights; opt-out & history reset delete/stop personalization; tests pass. |
| P2-M4 | Background ingestion/publishing jobs, caching, retries, graceful fallback, and full `frontend/lib/api` live integration | Member 2 | pending | P2-M3, P1-M5 | Frontend loads live stories & motion assets with zero UI/design regressions; fallback preserves last verified edition & static posters. |

---

## Phase 3 — Integration, Testing and Launch

| Milestone | Task | Owner | Status | Dependencies | Acceptance Criteria |
|---|---|---|---|---|---|
| P3-M1 | End-to-end tests, citation/factual accuracy eval, prompt interpretation & recommendation eval | Member 2 | pending | Phase 2 complete | E2E suite passes; evaluation metrics logged (claim support & source link coverage). |
| P3-M2 | Security hardening, rate limiting, DB/API performance optimization, analytics & monitoring | Member 2 | pending | P3-M1 | Private routes authenticated; AI calls rate-limited; LCP/cached prompt latency targets measured. |
| P3-M3 | Scheduled ingestion/publishing, GitHub Actions CI/CD, Vercel + Render production deployment, beta launch checklist | Member 2 & Member 1 | pending | P3-M2 | CI/CD green; production environment live; 10–20 daily English stories edition ready for beta readers. |
