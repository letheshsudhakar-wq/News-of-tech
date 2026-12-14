-- News of Tech — Phase 3 Milestone 2
-- Partial and composite indexes for hot edition, verification, embedding, and personalization queries.

CREATE INDEX IF NOT EXISTS idx_stories_published_section
  ON public.stories(section, published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_claims_story_status
  ON public.claims(story_id, verification_status);

CREATE INDEX IF NOT EXISTS idx_claim_citations_citation_id
  ON public.claim_citations(citation_id);

CREATE INDEX IF NOT EXISTS idx_raw_items_unembedded
  ON public.raw_items(published_at DESC)
  WHERE embedding IS NULL;

CREATE INDEX IF NOT EXISTS idx_interactions_user_event
  ON public.interactions(user_id, event_type, created_at DESC);
