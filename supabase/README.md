# Supabase Database & Auth (`supabase/`)

This directory holds PostgreSQL + `pgvector` migrations and Supabase project configuration for **News of Tech**.

## Upcoming Milestones

- **P1-M2:** Create initial SQL migrations for:
  - `sources`, `raw_items`, `event_clusters`, `stories`, `claims`, `citations`, `media_assets`, `users`, `preferences`, `interactions`, `saved_editions`, `corrections`
  - `pgvector` extension enablement and Row-Level Security (RLS) policies.

## Local Development

Install or invoke the Supabase CLI (`npx supabase`) once Docker and project credentials are ready. Never commit `.env` or Supabase service role keys.
