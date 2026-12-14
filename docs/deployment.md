# Production Deployment Guide — News of Tech

## 1. Supabase (Database & Auth)

1. Rotate any development database passwords or secret keys before production launch.
2. Apply all SQL migrations (`0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_performance_indexes.sql`):
   ```bash
   cd backend
   python -m app.db.migrate
   ```
3. Verify `pgvector` and RLS are active on all domain tables.
4. Assign editorial staff `"app_metadata": {"role": "editor"}` in Supabase Auth so only authorized editors can access `/editorial/*` and `/metrics`.

## 2. Backend (Render)

Deploy using the root [`render.yaml`](../render.yaml) blueprint or `backend/Dockerfile`:
- **Root Directory:** `backend`
- **Health Check Path:** `/health/ready`
- **Required Environment Variables:**
  - `APP_ENV=production`
  - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
  - `DATABASE_URL=<Supabase pooler URI>`
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - `LLM_PROVIDER`, `LLM_MODEL`, `LLM_BASE_URL` (if `openai_compatible`), `LLM_API_KEY`
  - `RATE_LIMIT_ENABLED=true`

## 3. Frontend (Vercel)

1. Import the GitHub repository into Vercel and set **Root Directory** to `frontend`.
2. Vercel detects Next.js and applies [`frontend/vercel.json`](../frontend/vercel.json) security headers.
3. Set environment variables in Vercel:
   - `NEXT_PUBLIC_API_BASE_URL=https://your-render-service.onrender.com`
   - `NEXT_PUBLIC_USE_MOCK_API=false`
   - `NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-publishable-key>`

## 4. Scheduled Daily Edition (GitHub Actions)

Configure GitHub repository Secrets & Variables for `.github/workflows/daily-edition.yml`:
- **Secrets:** `DATABASE_URL`, `LLM_API_KEY`
- **Variables:** `LLM_PROVIDER`, `LLM_MODEL`, `LLM_BASE_URL`
