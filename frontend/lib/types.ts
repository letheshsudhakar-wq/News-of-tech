export type CategoryId =
  | "todays-edition"
  | "ai"
  | "startups"
  | "big-tech"
  | "gadgets"
  | "cybersecurity"
  | "science-space"
  | "evs-robotics"
  | "technology"
  | "my-feed";

export interface CategoryItem {
  id: CategoryId;
  label: string;
}

export interface SourceReference {
  id?: string;
  title: string;
  publisher: string;
  url: string;
}

export interface Story {
  alternativeVideos?: string[];
  generationStatus?: string;
  aiGenerated?: boolean;
  claims?: import("./integration/contracts").Claim[];
  corrections?: import("./integration/contracts").Correction[];
  timeline?: import("./editorial").TimelineEvent[];
  audioUrl?: string;
  id: string;
  slug: string;
  headline: string;
  summary: string;
  category: Exclude<CategoryId, "todays-edition" | "my-feed">;
  categoryLabel: string;
  author: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  updatedAt?: string;
  readingTime: string;
  posterImageUrl: string;
  motionVideoUrl?: string;
  mediaType?: "image" | "video";
  mediaAlt?: string;
  mediaAttribution: string;
  mediaProvenance?: string;
  isAiGeneratedIllustration?: boolean;
  quickRead: string;
  quickReadFacts?: string[];
  whyItMatters?: string;
  deepRead: string[];
  sources?: SourceReference[];
  tags: string[];
  isFeatured?: boolean;
  isEditorsPick?: boolean;
  isInDepth?: boolean;
  isLivingVisual?: boolean;
  visualDuration?: string;
}

export interface BreakingNewsItem {
  id: string;
  label: string;
  headline: string;
  timestamp: string;
  storyId: string;
}

export interface TrendingItem {
  rank: number;
  id: string;
  headline: string;
  categoryLabel: string;
  readingTime: string;
  storyId: string;
}

export interface TopicTile {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  categoryId: CategoryId;
  imageUrl: string;
}

export interface PromptSuggestionItem {
  id: string;
  label: string;
  prompt: string;
}

export type EditionRegion =
  "Global Edition" | "India Edition" | "US Edition" | "Europe Edition";

export type ReadingDepthPreference = "quick" | "balanced" | "deep";
export type TimeRangePreference = "24h" | "7d" | "30d";

export interface UserPreferences {
  remember?: boolean;
  recent?: string[];
  positions?: Record<string, number>;
  followedTopics: string[];
  excludedTopics: string[];
  readingDepth: ReadingDepthPreference;
  timeRange: TimeRangePreference;
}

export type InteractionEventType =
  | "article_opened"
  | "article_saved"
  | "article_unsaved"
  | "topic_followed"
  | "topic_unfollowed"
  | "feedback_positive"
  | "feedback_negative"
  | "reading_completed";

export interface InteractionEvent {
  type: InteractionEventType;
  targetId: string;
  timestamp: string;
}
