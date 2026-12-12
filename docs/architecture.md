# News of Tech — Architecture Overview (Phase 1 Foundation)

## Product Identity

**News of Tech (The Living Newspaper)** is an AI-powered global technology newspaper offering:
- Poster-first hover-to-play motion visuals (4–8s muted loops, tap-to-play on touch, reduced-motion aware).
- Layered reading (**Quick Read** summaries + key facts, **Deep Read** full explanations + timelines + claims/citations).
- Natural-language **AI News Desk** prompt-driven feeds (Phase 2).
- Behavior-informed **My Feed** with explicit user controls, opt-out, and history deletion (Phase 2).

## Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS (`frontend/`)
- **Backend:** Python FastAPI + Pydantic v2 (`backend/`)
- **Database & Auth:** Supabase PostgreSQL + `pgvector`, Supabase Auth & Storage (`supabase/`)
- **Contracts:** Shared TypeScript interfaces, OpenAPI Phase 1 spec, and mock JSON fixtures (`contracts/`)

## Target Data Flow (End-to-End)

```text
Permitted Sources (RSS, official blogs, licensed APIs)
  → Ingestion & Normalization (canonical URLs, hashes)
  → Event Clustering (semantic embeddings)
  → Research → Writing → Verification → Visual Preparation
  → Editorial Approval & Publishing
  → PostgreSQL + Storage/CDN
  → FastAPI (GET /edition, GET /stories/{id}, GET /search, /feed*)
  → Next.js Frontend (frontend/lib/api)
```

## Security & Editorial Guardrails

- **No Instagram scraping** and **no paywall bypassing**.
- **No full copyrighted article republication**: store permitted excerpts, synthesize grounded summaries, and link to publishers.
- **Untrusted ingested text**: sanitize and isolate external content to prevent prompt injection.
- **Verification before publishing**: hold unsupported or disputed claims for human review; retain the last verified edition if AI services fail.
- **Visual provenance**: always label generated editorial illustrations (`is_generated: true`); fall back to static posters if motion assets fail.
