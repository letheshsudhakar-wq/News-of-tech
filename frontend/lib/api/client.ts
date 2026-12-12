import editionFixture from "@contracts/fixtures/edition.json";
import healthFixture from "@contracts/fixtures/health.json";
import searchFixture from "@contracts/fixtures/search.json";
import storyDetailFixture from "@contracts/fixtures/story_detail.json";
import type {
  EditionResponse,
  HealthResponse,
  SearchResponse,
  StoryDetailResponse,
} from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK_API !== "false";

export class ApiClientError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
  }
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new ApiClientError(
      `API request failed (${response.status}) for ${path}`,
      response.status
    );
  }

  return (await response.json()) as T;
}

export async function getHealth(): Promise<HealthResponse> {
  if (USE_MOCK_API) {
    return healthFixture as HealthResponse;
  }
  return fetchJson<HealthResponse>("/health");
}

export async function getEdition(topic?: string): Promise<EditionResponse> {
  if (USE_MOCK_API) {
    return editionFixture as EditionResponse;
  }
  const query = topic ? `?topic=${encodeURIComponent(topic)}` : "";
  return fetchJson<EditionResponse>(`/edition${query}`);
}

export async function getStoryDetail(id: string): Promise<StoryDetailResponse> {
  if (USE_MOCK_API) {
    return storyDetailFixture as StoryDetailResponse;
  }
  return fetchJson<StoryDetailResponse>(`/stories/${encodeURIComponent(id)}`);
}

export async function searchStories(params: {
  q?: string;
  topic?: string;
  limit?: number;
  offset?: number;
}): Promise<SearchResponse> {
  if (USE_MOCK_API) {
    return searchFixture as SearchResponse;
  }
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set("q", params.q);
  if (params.topic) searchParams.set("topic", params.topic);
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));
  if (params.offset !== undefined) searchParams.set("offset", String(params.offset));
  const qs = searchParams.toString();
  return fetchJson<SearchResponse>(`/search${qs ? `?${qs}` : ""}`);
}
