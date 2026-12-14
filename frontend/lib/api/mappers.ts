import type {
  EditionResponse,
  StoryDetail,
  StorySummary,
} from "./types";
import type { CategoryId, Story } from "@/lib/types";

type StoryCategory = Exclude<CategoryId, "todays-edition" | "my-feed">;

const TOPIC_TO_CATEGORY: Record<string, StoryCategory> = {
  ai: "ai",
  startups: "startups",
  "big tech": "big-tech",
  gadgets: "gadgets",
  cybersecurity: "cybersecurity",
  space: "science-space",
  "science & space": "science-space",
  "ev & energy": "evs-robotics",
  robotics: "evs-robotics",
};

function mapCategory(primaryTopic: string): StoryCategory {
  const key = primaryTopic.trim().toLowerCase();
  return TOPIC_TO_CATEGORY[key] ?? "ai";
}

function formatPublishedLabel(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function mapStorySummaryToUI(
  summary: StorySummary,
  detail?: StoryDetail
): Story {
  const explanationParagraphs = detail?.explanation
    ? detail.explanation
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return {
    id: summary.id,
    slug: summary.slug,
    headline: summary.headline,
    summary: summary.summary,
    category: mapCategory(summary.primary_topic),
    categoryLabel: summary.primary_topic,
    author: "News of Tech AI Desk",
    sourceName: summary.primary_source.publisher,
    sourceUrl: summary.primary_source.url,
    publishedAt: formatPublishedLabel(summary.published_at),
    updatedAt: formatPublishedLabel(summary.updated_at),
    readingTime: `${summary.read_time_minutes} min read`,
    posterImageUrl: summary.media.poster_url || "/images/hero-ai.svg",
    motionVideoUrl: summary.media.video_url ?? undefined,
    mediaType: summary.media.video_url ? "video" : "image",
    mediaAlt: summary.media.alt_text,
    mediaAttribution: summary.media.caption ?? summary.media.provenance,
    mediaProvenance: summary.media.provenance,
    isAiGeneratedIllustration: summary.media.is_generated,
    quickRead: summary.summary,
    quickReadFacts: detail?.key_facts ?? [],
    whyItMatters: detail?.why_it_matters || undefined,
    deepRead:
      explanationParagraphs.length > 0 ? explanationParagraphs : [summary.summary],
    sources:
      detail && detail.citations.length > 0
        ? detail.citations.map((cit) => ({
            title: cit.title,
            publisher: cit.publisher,
            url: cit.url,
          }))
        : [
            {
              title: summary.headline,
              publisher: summary.primary_source.publisher,
              url: summary.primary_source.url,
            },
          ],
    tags: summary.topic_tags,
    isFeatured: summary.section === "lead",
    isEditorsPick: summary.section === "editors_pick",
    isInDepth: summary.section === "in_depth",
    isLivingVisual:
      summary.section === "visual_brief" || Boolean(summary.media.video_url),
    visualDuration: summary.media.duration_seconds
      ? `${summary.media.duration_seconds}s`
      : undefined,
  };
}

export function mapEditionToUIStories(edition: EditionResponse): Story[] {
  const seen = new Set<string>();
  const collected: Story[] = [];
  const candidates: (StorySummary | null)[] = [
    edition.lead_story,
    ...edition.editors_picks,
    ...edition.visual_briefs,
    ...edition.in_depth,
  ];

  for (const item of candidates) {
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    collected.push(mapStorySummaryToUI(item));
  }
  return collected;
}
