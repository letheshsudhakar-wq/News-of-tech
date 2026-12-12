-- News of Tech — Phase 1 Milestone 2
-- Initial PostgreSQL + pgvector schema for core editorial, media, and personalization entities.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- Shared trigger helper to keep updated_at current on row updates
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Permitted news sources registry
CREATE TABLE IF NOT EXISTS public.sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  feed_url TEXT NOT NULL UNIQUE,
  source_type TEXT NOT NULL CHECK (
    source_type IN ('rss', 'official_blog', 'licensed_api', 'research_announcement')
  ),
  license_terms TEXT NOT NULL,
  quality_score NUMERIC(3, 2) NOT NULL DEFAULT 0.70 CHECK (quality_score >= 0 AND quality_score <= 1),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_fetched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_sources_updated_at
  BEFORE UPDATE ON public.sources
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Raw ingested items (permitted metadata & excerpts only; never full copyrighted article bodies)
CREATE TABLE IF NOT EXISTS public.raw_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.sources(id) ON DELETE RESTRICT,
  canonical_url TEXT NOT NULL UNIQUE,
  url_hash TEXT NOT NULL UNIQUE,
  content_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  author TEXT,
  published_at TIMESTAMPTZ NOT NULL,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  permitted_excerpt TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  embedding vector(768),
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_raw_items_source_id ON public.raw_items(source_id);
CREATE INDEX IF NOT EXISTS idx_raw_items_published_at ON public.raw_items(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_items_content_hash ON public.raw_items(content_hash);

-- 3. Event clusters grouping multi-source coverage of the same event
CREATE TABLE IF NOT EXISTS public.event_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  canonical_title TEXT NOT NULL,
  topic_tags TEXT[] NOT NULL DEFAULT '{}',
  centroid_embedding vector(768),
  first_seen_at TIMESTAMPTZ NOT NULL,
  last_updated_at TIMESTAMPTZ NOT NULL,
  item_count INTEGER NOT NULL DEFAULT 0 CHECK (item_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_clusters_topic_tags ON public.event_clusters USING GIN(topic_tags);
CREATE INDEX IF NOT EXISTS idx_event_clusters_last_updated ON public.event_clusters(last_updated_at DESC);

CREATE TABLE IF NOT EXISTS public.event_cluster_items (
  cluster_id UUID NOT NULL REFERENCES public.event_clusters(id) ON DELETE CASCADE,
  raw_item_id UUID NOT NULL REFERENCES public.raw_items(id) ON DELETE CASCADE,
  similarity_score NUMERIC(4, 3),
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cluster_id, raw_item_id)
);

-- 4. Media assets (poster-first living visuals with mandatory provenance & license metadata)
CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('poster', 'motion_loop', 'editorial_illustration')),
  poster_url TEXT NOT NULL,
  video_url TEXT,
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR (duration_seconds >= 1 AND duration_seconds <= 15)),
  alt_text TEXT NOT NULL,
  caption TEXT,
  is_generated BOOLEAN NOT NULL DEFAULT FALSE,
  provenance TEXT NOT NULL,
  license_status TEXT NOT NULL CHECK (
    license_status IN ('licensed', 'public_domain', 'publisher_permitted', 'ai_generated_labeled')
  ),
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Curated editorial stories
CREATE TABLE IF NOT EXISTS public.stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  cluster_id UUID NOT NULL REFERENCES public.event_clusters(id) ON DELETE RESTRICT,
  media_asset_id UUID NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  key_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  why_it_matters TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  section TEXT NOT NULL DEFAULT 'general' CHECK (
    section IN ('lead', 'editors_pick', 'visual_brief', 'in_depth', 'trending', 'general')
  ),
  topic_tags TEXT[] NOT NULL DEFAULT '{}',
  primary_topic TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Global',
  companies TEXT[] NOT NULL DEFAULT '{}',
  read_time_minutes INTEGER NOT NULL DEFAULT 3 CHECK (read_time_minutes >= 1),
  is_breaking BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'pending_review', 'approved', 'published', 'retracted')
  ),
  embedding vector(768),
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_stories_updated_at
  BEFORE UPDATE ON public.stories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_stories_status_published ON public.stories(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_section ON public.stories(section);
CREATE INDEX IF NOT EXISTS idx_stories_primary_topic ON public.stories(primary_topic);
CREATE INDEX IF NOT EXISTS idx_stories_topic_tags ON public.stories USING GIN(topic_tags);
CREATE INDEX IF NOT EXISTS idx_stories_companies ON public.stories USING GIN(companies);
CREATE INDEX IF NOT EXISTS idx_stories_fts ON public.stories
  USING GIN (to_tsvector('english', COALESCE(headline, '') || ' ' || COALESCE(summary, '') || ' ' || COALESCE(explanation, '')));

-- 6. Source citations
CREATE TABLE IF NOT EXISTS public.citations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.sources(id) ON DELETE RESTRICT,
  raw_item_id UUID REFERENCES public.raw_items(id) ON DELETE SET NULL,
  publisher TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  excerpt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Factual & analytical claims linked to citations
CREATE TABLE IF NOT EXISTS public.claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  statement TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    verification_status IN ('verified', 'unconfirmed', 'disputed', 'pending_review')
  ),
  is_analysis BOOLEAN NOT NULL DEFAULT FALSE,
  confidence_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claims_story_id ON public.claims(story_id);

CREATE TABLE IF NOT EXISTS public.claim_citations (
  claim_id UUID NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
  citation_id UUID NOT NULL REFERENCES public.citations(id) ON DELETE CASCADE,
  PRIMARY KEY (claim_id, citation_id)
);

-- 8. Public corrections, clarifications & retractions
CREATE TABLE IF NOT EXISTS public.corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  correction_type TEXT NOT NULL CHECK (
    correction_type IN ('correction', 'clarification', 'retraction')
  ),
  corrected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS idx_corrections_story_id ON public.corrections(story_id, corrected_at DESC);

-- 9. Reader profiles (minimal personal data, linked to Supabase auth.users when present)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY,
  email TEXT,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'reader' CHECK (role IN ('reader', 'editor', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Attach FK to Supabase auth.users if running in a Supabase environment
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND constraint_name = 'fk_users_auth_users'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT fk_users_auth_users
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END
$$;

-- 10. User personalization preferences & opt-out controls
CREATE TABLE IF NOT EXISTS public.preferences (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  preferred_topics TEXT[] NOT NULL DEFAULT '{}',
  muted_topics TEXT[] NOT NULL DEFAULT '{}',
  preferred_depth TEXT NOT NULL DEFAULT 'quick' CHECK (preferred_depth IN ('quick', 'deep')),
  personalization_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_preferences_updated_at
  BEFORE UPDATE ON public.preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 11. User reading & feedback interactions (explicit & completion signals)
CREATE TABLE IF NOT EXISTS public.interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('save', 'like', 'hide', 'complete_read', 'topic_visit')
  ),
  reading_depth TEXT CHECK (reading_depth IS NULL OR reading_depth IN ('quick', 'deep')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interactions_user_created ON public.interactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interactions_story_id ON public.interactions(story_id);

-- 12. Saved prompt-driven editions
CREATE TABLE IF NOT EXISTS public.saved_editions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  prompt_text TEXT,
  parsed_filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  story_ids TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_saved_editions_updated_at
  BEFORE UPDATE ON public.saved_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_saved_editions_user_id ON public.saved_editions(user_id, created_at DESC);

-- 13. Editorial & admin audit log
CREATE TABLE IF NOT EXISTS public.editorial_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.editorial_audit_logs(entity_type, entity_id);
