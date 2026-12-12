-- News of Tech — Phase 1 Milestone 2
-- Row-Level Security (RLS) policies protecting private user data, raw ingestion records,
-- and unpublished stories while allowing public read access to published stories.

ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_cluster_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claim_citations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read access to published stories and their supporting transparency records
CREATE POLICY "Public can read published stories"
  ON public.stories
  FOR SELECT
  USING (status = 'published');

CREATE POLICY "Public can read media for published stories"
  ON public.media_assets
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.media_asset_id = media_assets.id
        AND s.status = 'published'
    )
  );

CREATE POLICY "Public can read claims for published stories"
  ON public.claims
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.id = claims.story_id
        AND s.status = 'published'
    )
  );

CREATE POLICY "Public can read citations for published stories"
  ON public.citations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.claim_citations cc
      JOIN public.claims c ON c.id = cc.claim_id
      JOIN public.stories s ON s.id = c.story_id
      WHERE cc.citation_id = citations.id
        AND s.status = 'published'
    )
  );

CREATE POLICY "Public can read claim citations for published stories"
  ON public.claim_citations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.claims c
      JOIN public.stories s ON s.id = c.story_id
      WHERE c.id = claim_citations.claim_id
        AND s.status = 'published'
    )
  );

CREATE POLICY "Public can read corrections for published or retracted stories"
  ON public.corrections
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.id = corrections.story_id
        AND s.status IN ('published', 'retracted')
    )
  );

CREATE POLICY "Public can read active source metadata"
  ON public.sources
  FOR SELECT
  USING (is_active = TRUE);

-- User-owned RLS policies (only attached when Supabase auth.uid() function exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    EXECUTE 'CREATE POLICY "Users can read own profile" ON public.users FOR SELECT USING (auth.uid() = id)';
    EXECUTE 'CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id)';

    EXECUTE 'CREATE POLICY "Users can manage own preferences" ON public.preferences FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)';
    EXECUTE 'CREATE POLICY "Users can manage own interactions" ON public.interactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)';
    EXECUTE 'CREATE POLICY "Users can manage own saved editions" ON public.saved_editions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)';
  END IF;
END
$$;
