import { STORIES } from "@/lib/mock-news";
import type { Story } from "@/lib/types";
import {
  getEdition,
  getStoryDetail,
  interpretFeedPrompt,
  searchStories,
  USE_MOCK_API,
} from "./client";
import { mapEditionToUIStories, mapStorySummaryToUI } from "./mappers";

/**
 * Fetch published edition stories for the UI.
 * Falls back cleanly to Member 1's mock STORIES when mock mode is enabled,
 * backend is unreachable, or no live stories are published yet.
 */
export async function fetchEditionStoriesForUI(): Promise<{
  stories: Story[];
  isLive: boolean;
}> {
  if (USE_MOCK_API) {
    return { stories: STORIES, isLive: false };
  }

  try {
    const edition = await getEdition();
    const mapped = mapEditionToUIStories(edition);
    if (mapped.length === 0) {
      return { stories: STORIES, isLive: false };
    }
    return { stories: mapped, isLive: true };
  } catch {
    return { stories: STORIES, isLive: false };
  }
}

/**
 * Fetch full Quick Read & Deep Read detail for a story slug/id,
 * falling back to provided or mock stories if unavailable.
 */
export async function fetchStoryBySlugForUI(
  slug: string,
  fallbackStory?: Story
): Promise<Story | null> {
  if (USE_MOCK_API) {
    return fallbackStory ?? STORIES.find((s) => s.slug === slug) ?? null;
  }

  try {
    const detailResp = await getStoryDetail(slug);
    return mapStorySummaryToUI(detailResp.story, detailResp.story);
  } catch {
    return fallbackStory ?? STORIES.find((s) => s.slug === slug) ?? null;
  }
}

/**
 * Interpret an AI News Desk prompt against the backend when live mode is active,
 * falling back to deterministic local matching over available stories.
 */
export async function interpretPromptForUI(
  prompt: string,
  fallbackStories: Story[]
): Promise<Story[]> {
  const localFilter = () => {
    const q = prompt.toLowerCase();
    const filtered = fallbackStories.filter((s) => {
      if (
        (q.includes("without gadgets") || q.includes("exclude gadgets")) &&
        s.category === "gadgets"
      ) {
        return false;
      }
      return (
        s.headline.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.categoryLabel.toLowerCase().includes(q) ||
        s.tags.some((t) => q.includes(t.toLowerCase())) ||
        q.includes("briefing") ||
        q.includes("india") ||
        q.includes("ai") ||
        q.includes("cyber")
      );
    });
    return (filtered.length > 0 ? filtered : fallbackStories).slice(0, 3);
  };

  if (USE_MOCK_API) {
    return localFilter();
  }

  try {
    const res = await interpretFeedPrompt({ prompt, limit: 6 });
    if (res.items.length > 0) {
      return res.items.map((item) => mapStorySummaryToUI(item)).slice(0, 3);
    }
    return localFilter();
  } catch {
    return localFilter();
  }
}

/**
 * Search stories via FastAPI GET /search when live mode is enabled,
 * falling back to local filtering over available stories.
 */
export async function searchStoriesForUI(
  query: string,
  fallbackStories: Story[]
): Promise<Story[]> {
  const q = query.trim().toLowerCase();
  const localSearch = () =>
    q
      ? fallbackStories.filter(
          (s) =>
            s.headline.toLowerCase().includes(q) ||
            s.summary.toLowerCase().includes(q) ||
            s.categoryLabel.toLowerCase().includes(q) ||
            s.sourceName.toLowerCase().includes(q) ||
            s.tags.some((t) => t.toLowerCase().includes(q))
        )
      : fallbackStories.slice(0, 4);

  if (USE_MOCK_API || !q) {
    return localSearch();
  }

  try {
    const res = await searchStories({ q: query.trim(), limit: 10 });
    if (res.items.length > 0) {
      return res.items.map((item) => mapStorySummaryToUI(item));
    }
    return localSearch();
  } catch {
    return localSearch();
  }
}
