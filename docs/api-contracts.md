# Phase 1 API Contracts & Mock Fixtures

All Phase 1 schemas live in `contracts/types.ts` and `contracts/openapi.phase1.json`, mirrored by Pydantic models in `backend/app/schemas/contracts.py`.

## Endpoints

| Method & Path | Status (P1-M1) | Description | Fixture |
|---|---|---|---|
| `GET /health` | Implemented | Service health, version, environment, UTC timestamp | `contracts/fixtures/health.json` |
| `GET /edition` | Contract & Fixture ready (DB wiring in P1-M4) | Daily curated edition (lead, editor's picks, visual briefs, in-depth, trending, topics) | `contracts/fixtures/edition.json` |
| `GET /stories/{id}` | Contract & Fixture ready (DB wiring in P1-M4) | Full Quick Read & Deep Read story detail with claims, citations, timeline & corrections | `contracts/fixtures/story_detail.json` |
| `GET /search` | Contract & Fixture ready (DB wiring in P1-M4) | Search published stories by query `q`, `topic`, `limit`, `offset` | `contracts/fixtures/search.json` |

## Using Mock Fixtures (Member 1)

`frontend/lib/api/client.ts` checks `NEXT_PUBLIC_USE_MOCK_API` (default `true` in `.env.example`) and returns strongly typed mock data matching `contracts/types.ts` so UI development can proceed independently of live backend/database setup.
