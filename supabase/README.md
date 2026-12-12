# Supabase Database & Auth (`supabase/`)

This directory holds PostgreSQL + `pgvector` migrations and Supabase project configuration for **News of Tech**.

## Status (P1-M2)

Initial SQL migrations created in `supabase/migrations/`:
- `0001_initial_schema.sql`: Core PostgreSQL + `pgvector` schema (`sources`, `raw_items`, `event_clusters`, `event_cluster_items`, `media_assets`, `stories`, `citations`, `claims`, `claim_citations`, `corrections`, `users`, `preferences`, `interactions`, `saved_editions`, `editorial_audit_logs`).
- `0002_rls_policies.sql`: Row-Level Security policies protecting user data, raw ingestion records, and unpublished stories.

## Applying Migrations

Using Supabase CLI (with linked project or Docker):
```bash
npx supabase db push
```

Or directly via `DATABASE_URL` from `backend/`:
```bash
python -m app.db.migrate
```

Never commit `.env` or Supabase service role keys.
