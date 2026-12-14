/**
 * Shared TypeScript contracts for News of Tech — Phase 1.
 * Maintained by Member 2; consumed by Member 1 via frontend/lib/api and contracts/fixtures.
 */

export type PublicationStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "published"
  | "retracted";

export type ClaimVerificationStatus =
  | "verified"
  | "unconfirmed"
  | "disputed"
  | "pending_review";

export type ReadingDepth = "quick" | "deep";

export type EditionSection =
  | "lead"
  | "editors_pick"
  | "visual_brief"
  | "in_depth"
  | "trending"
  | "general";

export type MediaKind = "poster" | "motion_loop" | "editorial_illustration";

export type LicenseStatus =
  | "licensed"
  | "public_domain"
  | "publisher_permitted"
  | "ai_generated_labeled";

export interface Source {
  id: string;
  name: string;
  domain: string;
  feed_url: string;
  source_type: "rss" | "official_blog" | "licensed_api" | "research_announcement";
  license_terms: string;
  quality_score: number;
  is_active: boolean;
  created_at: string;
}

export interface RawItem {
  id: string;
  source_id: string;
  canonical_url: string;
  url_hash: string;
  content_hash: string;
  title: string;
  publisher: string;
  author: string | null;
  published_at: string;
  ingested_at: string;
  permitted_excerpt: string;
  language: string;
}

export interface EventCluster {
  id: string;
  slug: string;
  canonical_title: string;
  topic_tags: string[];
  first_seen_at: string;
  last_updated_at: string;
  item_count: number;
}

export interface Citation {
  id: string;
  source_id: string;
  publisher: string;
  title: string;
  url: string;
  published_at: string;
  excerpt: string | null;
}

export interface Claim {
  id: string;
  statement: string;
  verification_status: ClaimVerificationStatus;
  citation_ids: string[];
  is_analysis: boolean;
}

export interface MediaAsset {
  id: string;
  kind: MediaKind;
  poster_url: string;
  video_url: string | null;
  duration_seconds: number | null;
  alt_text: string;
  caption: string | null;
  is_generated: boolean;
  provenance: string;
  license_status: LicenseStatus;
}

export interface Correction {
  id: string;
  story_id: string;
  summary: string;
  correction_type: "correction" | "clarification" | "retraction";
  corrected_at: string;
  version: number;
}

export interface TimelineEvent {
  date: string;
  label: string;
  detail: string;
}

export interface StorySummary {
  id: string;
  slug: string;
  cluster_id: string;
  headline: string;
  summary: string;
  section: EditionSection;
  topic_tags: string[];
  primary_topic: string;
  region: string;
  companies: string[];
  read_time_minutes: number;
  is_breaking: boolean;
  status: PublicationStatus;
  published_at: string;
  updated_at: string;
  media: MediaAsset;
  source_count: number;
  primary_source: Pick<Citation, "publisher" | "url">;
}

export interface StoryDetail extends StorySummary {
  key_facts: string[];
  why_it_matters: string;
  explanation: string;
  timeline: TimelineEvent[];
  claims: Claim[];
  citations: Citation[];
  corrections: Correction[];
}

export interface TrendingItem {
  rank: number;
  story_id: string;
  headline: string;
  primary_topic: string;
  read_time_minutes: number;
}

export interface TopicCategory {
  slug: string;
  name: string;
  subtitle: string;
  story_count: number;
}

export interface User {
  id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
}

export interface UserPreference {
  user_id: string;
  preferred_topics: string[];
  muted_topics: string[];
  preferred_depth: ReadingDepth;
  personalization_enabled: boolean;
  updated_at: string;
}

export interface Interaction {
  id: string;
  user_id: string;
  story_id: string;
  event_type: "save" | "like" | "hide" | "complete_read" | "topic_visit";
  reading_depth: ReadingDepth | null;
  created_at: string;
}

export interface SavedEdition {
  id: string;
  user_id: string;
  name: string;
  prompt_text: string | null;
  story_ids: string[];
  created_at: string;
}

/* ---------- Phase 1 API Response Contracts ---------- */

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface EditionResponse {
  edition_date: string;
  edition_title: string;
  location_label: string;
  is_fallback: boolean;
  generated_at: string;
  lead_story: StorySummary | null;
  editors_picks: StorySummary[];
  visual_briefs: StorySummary[];
  in_depth: StorySummary[];
  trending: TrendingItem[];
  topics: TopicCategory[];
}

export interface StoryDetailResponse {
  story: StoryDetail;
  related_stories: StorySummary[];
}

export interface SearchResponse {
  query: string;
  topic: string | null;
  total: number;
  limit: number;
  offset: number;
  items: StorySummary[];
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

/* ---------- Phase 2 Personalization & Prompt Feed Contracts ---------- */

export type TimeWindow = "24h" | "7d" | "30d" | "all";
export type PreferredFeedDepth = "quick" | "balanced" | "deep";

export interface PromptFilterSchema {
  topics: string[];
  excluded_topics: string[];
  companies: string[];
  regions: string[];
  time_window: TimeWindow;
  preferred_depth: PreferredFeedDepth;
}

export interface FeedInterpretRequest {
  prompt: string;
  limit?: number;
}

export interface FeedInterpretResponse {
  prompt: string;
  filters: PromptFilterSchema;
  used_llm: boolean;
  total: number;
  items: StorySummary[];
}

export interface FeedResponse {
  is_personalized: boolean;
  personalization_enabled: boolean;
  applied_filters: PromptFilterSchema;
  applied_weights: Record<string, number>;
  total: number;
  items: StorySummary[];
}

export interface InteractionEventRequest {
  story_id?: string | null;
  target_id?: string | null;
  event_type: string;
  reading_depth?: ReadingDepth | null;
}

export interface InteractionEventResponse {
  recorded: boolean;
  normalized_event: string;
  interaction_id: string | null;
}

export interface SavedEditionCreateRequest {
  name: string;
  prompt_text?: string | null;
  parsed_filters?: PromptFilterSchema | null;
  story_ids: string[];
}

export interface SavedEditionResponse {
  id: string;
  name: string;
  prompt_text: string | null;
  parsed_filters: PromptFilterSchema | null;
  story_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface UserPreferenceUpdateRequest {
  preferred_topics?: string[];
  muted_topics?: string[];
  preferred_depth?: ReadingDepth;
  personalization_enabled?: boolean;
}

export interface HistoryResetResponse {
  interactions_deleted: number;
  preferences_reset: boolean;
}
