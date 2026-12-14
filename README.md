# News of Tech — The Living Newspaper

> **See the story. Understand the story. Control what comes next.**

News of Tech is an AI-powered global technology newspaper combining an editorial newspaper layout, hover-to-play motion visuals, layered reading (**Quick Read** and **Deep Read**), behavioral personalization, and natural-language prompt-driven feeds (**AI News Desk**).

---

## Tech Stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS
- **Backend:** Python, FastAPI, Pydantic v2
- **Database & Auth:** Supabase (PostgreSQL + `pgvector`, Supabase Auth & Storage)
- **AI Pipeline:** Provider-independent LLM adapter + structured Python agents (Phase 2)
- **Media:** Poster-first native HTML5 `<video>` (WebM/MP4) with static poster fallbacks

## Monorepo Layout

```text
.
├── frontend/          # Next.js + TypeScript + Tailwind CSS (UI owned by Member 1; lib/api by Member 2)
├── backend/           # FastAPI application, ingestion, AI pipeline, tests (Member 2)
├── supabase/          # PostgreSQL + pgvector migrations and Supabase config (Member 2)
├── contracts/         # Shared OpenAPI schema, TypeScript types & mock fixtures (Shared, maintained by Member 2)
├── docs/              # Architecture, API contracts & editorial/security documentation
├── .github/           # PR template & code ownership rules
├── TASKS.md           # Phase/milestone tracker with owners & acceptance criteria
├── CONTRIBUTING.md    # Branching, ownership boundaries & review workflow
└── .env.example       # Environment variable placeholders (never commit real secrets)
```

## Quick Start (Phase 1 Foundation)

### 1. Environment Setup

Copy `.env.example` to `.env` (and/or `backend/.env`, `frontend/.env.local`) and configure values as needed.

### 2. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
cd backend
pytest
```

### 3. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:3000`. By default (`NEXT_PUBLIC_USE_MOCK_API=true`), `frontend/lib/api` can serve typed mock fixtures from `contracts/fixtures/` so UI development proceeds independently.

## Deployment & Operations

- Deployment guide: [`docs/deployment.md`](docs/deployment.md)
- Beta launch checklist: [`docs/beta-launch-checklist.md`](docs/beta-launch-checklist.md)
- CI/CD & daily schedule: `.github/workflows/ci.yml` and `.github/workflows/daily-edition.yml`

## Editorial & Security Principles

- Permitted RSS feeds, official blogs, and licensed APIs only (**Instagram scraping is strictly excluded**).
- Never bypass paywalls or republish full copyrighted articles.
- Require source attribution and evidence for material factual claims.
- Treat ingested external text as untrusted input; never expose API keys or secrets.
