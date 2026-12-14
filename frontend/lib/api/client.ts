import {
  EDITION_MOCK,
  HEALTH_MOCK,
  SEARCH_MOCK,
  STORY_DETAIL_MOCK,
} from "./mock-responses";
import type {
  EditionResponse,
  FeedInterpretRequest,
  FeedInterpretResponse,
  FeedResponse,
  HealthResponse,
  HistoryResetResponse,
  InteractionEventRequest,
  InteractionEventResponse,
  SavedEditionCreateRequest,
  SavedEditionResponse,
  SearchResponse,
  StoryDetailResponse,
  UserPreferenceUpdateRequest,
} from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK_API !== "false";

const DEFAULT_TIMEOUT_MS = 8000;
const CLIENT_CACHE_TTL_MS = 30000;

const responseCache = new Map<string, { expiresAt: number; value: unknown }>();

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

function getCached<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  responseCache.set(key, {
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
    value,
  });
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  options?: { retries?: number; timeoutMs?: number; cacheKey?: string }
): Promise<T> {
  const cacheKey = options?.cacheKey;
  if (cacheKey) {
    const cached = getCached<T>(cacheKey);
    if (cached !== null) return cached;
  }

  const retries = options?.retries ?? 1;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...(init?.headers ?? {}),
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        const err = new ApiClientError(
          `API request failed (${response.status}) for ${path}`,
          response.status
        );
        if (response.status >= 500 && attempt < retries) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
          continue;
        }
        throw err;
      }

      const data = (await response.json()) as T;
      if (cacheKey) setCached(cacheKey, data);
      return data;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (err instanceof ApiClientError && err.status < 500) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

export async function getHealth(): Promise<HealthResponse> {
  if (USE_MOCK_API) {
    return HEALTH_MOCK;
  }
  return fetchJson<HealthResponse>("/health");
}

export async function getEdition(topic?: string): Promise<EditionResponse> {
  if (USE_MOCK_API) {
    const edition = EDITION_MOCK;
    if (!topic || !topic.trim()) {
      return edition;
    }
    const clean = topic.trim().toLowerCase();
    const matchesTopic = (s: EditionResponse["editors_picks"][number]) =>
      s.primary_topic.toLowerCase() === clean ||
      s.topic_tags.some((t) => t.toLowerCase() === clean);

    return {
      ...edition,
      lead_story:
        edition.lead_story && matchesTopic(edition.lead_story)
          ? edition.lead_story
          : null,
      editors_picks: edition.editors_picks.filter(matchesTopic),
      visual_briefs: edition.visual_briefs.filter(matchesTopic),
      in_depth: edition.in_depth.filter(matchesTopic),
    };
  }
  const query = topic ? `?topic=${encodeURIComponent(topic)}` : "";
  return fetchJson<EditionResponse>(`/edition${query}`, undefined, {
    cacheKey: `edition:${topic ?? "all"}`,
  });
}

export async function getStoryDetail(id: string): Promise<StoryDetailResponse> {
  if (USE_MOCK_API) {
    return STORY_DETAIL_MOCK;
  }
  return fetchJson<StoryDetailResponse>(
    `/stories/${encodeURIComponent(id)}`,
    undefined,
    { cacheKey: `story:${id}` }
  );
}

export async function searchStories(params: {
  q?: string;
  topic?: string;
  limit?: number;
  offset?: number;
}): Promise<SearchResponse> {
  if (USE_MOCK_API) {
    const base = SEARCH_MOCK;
    const cleanQ = (params.q ?? "").trim().toLowerCase();
    const cleanTopic = (params.topic ?? "").trim().toLowerCase();
    const filtered = base.items.filter((item) => {
      const qOk =
        !cleanQ ||
        item.headline.toLowerCase().includes(cleanQ) ||
        item.summary.toLowerCase().includes(cleanQ) ||
        item.primary_topic.toLowerCase().includes(cleanQ) ||
        item.companies.some((c) => c.toLowerCase().includes(cleanQ));
      const topicOk =
        !cleanTopic ||
        item.primary_topic.toLowerCase() === cleanTopic ||
        item.topic_tags.some((t) => t.toLowerCase() === cleanTopic);
      return qOk && topicOk;
    });
    const offset = params.offset ?? 0;
    const limit = params.limit ?? 20;
    return {
      query: params.q ?? "",
      topic: params.topic ?? null,
      total: filtered.length,
      limit,
      offset,
      items: filtered.slice(offset, offset + limit),
    };
  }
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set("q", params.q);
  if (params.topic) searchParams.set("topic", params.topic);
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));
  if (params.offset !== undefined)
    searchParams.set("offset", String(params.offset));
  const qs = searchParams.toString();
  return fetchJson<SearchResponse>(`/search${qs ? `?${qs}` : ""}`);
}

/* ---------- Phase 2 Endpoints ---------- */

export async function interpretFeedPrompt(
  payload: FeedInterpretRequest,
  accessToken?: string
): Promise<FeedInterpretResponse> {
  return fetchJson<FeedInterpretResponse>(
    "/feed/interpret",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(payload),
    },
    { cacheKey: `interpret:${payload.limit ?? 20}:${payload.prompt.trim().toLowerCase()}` }
  );
}

export async function getPersonalizedFeed(
  params?: {
    topics?: string[];
    excluded_topics?: string[];
    time_window?: string;
    preferred_depth?: string;
    limit?: number;
  },
  accessToken?: string
): Promise<FeedResponse> {
  const sp = new URLSearchParams();
  params?.topics?.forEach((t) => sp.append("topics", t));
  params?.excluded_topics?.forEach((t) => sp.append("excluded_topics", t));
  if (params?.time_window) sp.set("time_window", params.time_window);
  if (params?.preferred_depth) sp.set("preferred_depth", params.preferred_depth);
  if (params?.limit !== undefined) sp.set("limit", String(params.limit));
  const qs = sp.toString();

  return fetchJson<FeedResponse>(`/feed${qs ? `?${qs}` : ""}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
}

export async function trackInteractionEvent(
  payload: InteractionEventRequest,
  accessToken: string
): Promise<InteractionEventResponse> {
  return fetchJson<InteractionEventResponse>("/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
}

export async function saveEdition(
  payload: SavedEditionCreateRequest,
  accessToken: string
): Promise<SavedEditionResponse> {
  return fetchJson<SavedEditionResponse>("/saved", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
}

export async function updatePreferences(
  payload: UserPreferenceUpdateRequest,
  accessToken: string
): Promise<unknown> {
  return fetchJson("/preferences", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
}

export async function resetPreferenceHistory(
  accessToken: string
): Promise<HistoryResetResponse> {
  return fetchJson<HistoryResetResponse>("/preferences/history", {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}
