# Phase 1 API Contracts & Mock Fixtures

All Phase 1 schemas live in `contracts/types.ts` and `contracts/openapi.phase1.json`, mirrored by Pydantic models in `backend/app/schemas/contracts.py`.

## Endpoints

| Method & Path | Status (P1-M1) | Description | Fixture |
|---|---|---|---|
| `GET /health` | Implemented | Service health, version, environment, UTC timestamp | `contracts/fixtures/health.json` |
| `GET /health/ready` | Implemented (P3-M2) | Database readiness probe (`200` ready / `503` unready) | — |
| `GET /metrics` | Implemented (P3-M2, editorial role) | Request latency (`avg`/`p95`), status buckets, rate-limit & analytics counters | — |
| `GET /auth/me`, `GET /auth/editorial-check` | Implemented (P1-M2) | Supabase JWT verification & editorial RBAC check | — |
| `GET /sources` | Implemented (P1-M3) | Active permitted news sources registry metadata | — |
| `POST /ingestion/run` | Implemented (P1-M3, editorial role) | Sync permitted sources & ingest normalized, deduplicated items | — |
| `GET /edition` | Implemented (P1-M4) | Daily curated edition (lead, editor's picks, visual briefs, in-depth, trending, topics) with last-verified fallback | `contracts/fixtures/edition.json` |
| `GET /stories/{id}` | Implemented (P1-M4) | Full Quick Read & Deep Read story detail with claims, citations, timeline & corrections | `contracts/fixtures/story_detail.json` |
| `GET /search` | Implemented (P1-M4) | Search published stories by query `q`, `topic`, `limit`, `offset` | `contracts/fixtures/search.json` |
| `POST /editorial/pipeline/run` | Implemented (P2-M2, editorial role) | Run Research → Writing → Verification → Visual pipeline over pending clusters | — |
| `POST /editorial/jobs/daily` | Implemented (P2-M4, editorial role) | Run full daily ingestion → clustering → editorial job with retries & cache invalidation | — |
| `GET /editorial/review-queue` | Implemented (P2-M2, editorial role) | List stories held for human editorial review or approval | — |
| `POST /editorial/stories/{id}/approve`, `reject`, `corrections` | Implemented (P2-M2, editorial role) | Approve/publish (requires citations), reject/retract, or log public corrections | — |
| `POST /feed/interpret` | Implemented (P2-M3) | Interpret natural-language prompt into structured filter chips & ranked stories | — |
| `GET /feed` | Implemented (P2-M3) | Personalized or cold-start feed using 35/25/20/10/10 ranking weights | — |
| `POST /events` | Implemented (P2-M3, auth) | Record explicit feedback & completion signals (ignores passive click noise) | — |
| `GET /saved`, `POST /saved`, `DELETE /saved/{id}` | Implemented (P2-M3, auth) | Manage saved custom editions and stories | — |
| `GET /preferences`, `PUT /preferences`, `DELETE /preferences/history` | Implemented (P2-M3, auth) | Manage topic preferences, opt-out, and history deletion | — |

## Using Mock Fixtures (Member 1)

`frontend/lib/api/client.ts` checks `NEXT_PUBLIC_USE_MOCK_API` (default `true` in `.env.example`) and returns strongly typed mock data matching `contracts/types.ts` so UI development can proceed independently of live backend/database setup.
