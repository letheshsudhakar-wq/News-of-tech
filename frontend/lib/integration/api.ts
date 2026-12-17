import type {
  Story,
  TopicTile,
  TrendingItem,
  BreakingNewsItem,
  CategoryId,
} from "../types";
import type {
  StorySummary,
  StoryDetail,
  SearchResponse,
  EditionResponse,
  FeedInterpretResponse,
  StoryDetailResponse,
  FeedResponse,
} from "./contracts";

export const demo =
  process.env.NEXT_PUBLIC_USE_MOCK_API === "true" ||
  (process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_USE_MOCK_API === undefined);
export const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(
  /\/$/,
  "",
);
export const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export const message = (e: unknown) =>
  e instanceof ApiError ? e.message : "News service unavailable. Please retry.";
export function safeUrl(value?: string | null, origin = base) {
  if (
    typeof value !== "string" ||
    !value ||
    value.includes("\\") ||
    value.includes("..")
  )
    return;
  if (
    (value.startsWith("/images/") || value.startsWith("/press-")) &&
    !value.startsWith("//")
  ) {
    return value;
  }
  try {
    const url =
      value.startsWith("/") && !value.startsWith("//")
        ? new URL(value, origin)
        : new URL(value);
    if (
      !url.username &&
      !url.password &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(url.hostname)))
    )
      return url.href;
  } catch {}
}
const pending = new Map<string, Promise<unknown>>();
type Options = {
  signal?: AbortSignal;
  body?: unknown;
  token?: string;
  method?: string;
  timeout?: number;
};
export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  if (!safeUrl(base) || !path.startsWith("/") || path.startsWith("//"))
    throw new ApiError(
      0,
      "Live news is not configured. Check the API address.",
    );
  const method = opts.method ?? (opts.body ? "POST" : "GET");
  const dedup = method === "GET" && !opts.signal && !opts.token;
  if (dedup && pending.has(path)) return pending.get(path) as Promise<T>;
  async function run() {
    for (let attempt = 0; ; attempt++) {
      const timer = AbortSignal.timeout(opts.timeout ?? 9000);
      const signal = opts.signal
        ? AbortSignal.any([timer, opts.signal])
        : timer;
      try {
        const res = await fetch(base + path, {
          signal,
          cache: "no-store",
          redirect: "error",
          credentials: "omit",
          method,
          headers: {
            Accept: "application/json",
            ...(opts.token ? { Authorization: "Bearer " + opts.token } : {}),
            ...(opts.body ? { "Content-Type": "application/json" } : {}),
          },
          body: opts.body ? JSON.stringify(opts.body) : undefined,
        });
        if (!res.ok)
          throw new ApiError(
            res.status,
            res.status === 401
              ? "Session expired. Sign in again."
              : res.status === 404
                ? "Item unavailable."
                : res.status === 429
                  ? "Too many requests. Try again later."
                  : "Request failed. Please retry.",
          );
        if (res.status === 204) return undefined as T;
        return (await res.json()) as T;
      } catch (e) {
        if (opts.signal?.aborted) throw new ApiError(499, "Request cancelled.");
        if (timer.aborted)
          throw new ApiError(408, "Request timed out. Please retry.");
        if (
          method === "GET" &&
          !attempt &&
          (e instanceof TypeError ||
            (e instanceof ApiError && [502, 503, 504].includes(e.status)))
        ) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        throw e instanceof ApiError
          ? e
          : new ApiError(
              0,
              e instanceof SyntaxError
                ? "Invalid news response."
                : "Cannot reach the news service.",
            );
      }
    }
  }
  const task = run();
  if (dedup) pending.set(path, task);
  try {
    return await task;
  } finally {
    if (dedup) pending.delete(path);
  }
}
export const validSlug = (s: string) =>
  typeof s === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(s);
const topics: Record<string, Story["category"]> = {
  ai: "ai",
  "artificial intelligence": "ai",
  "big tech": "big-tech",
  "ev & energy": "evs-robotics",
  robotics: "evs-robotics",
  space: "science-space",
  "science & space": "science-space",
  startups: "startups",
  gadgets: "gadgets",
  cybersecurity: "cybersecurity",
};
export const category = (name: string) =>
  Object.hasOwn(topics, name.toLowerCase())
    ? topics[name.toLowerCase()]
    : "technology";
export const topicName = (id: string) =>
  (
    ({
      ai: "AI",
      "big-tech": "Big Tech",
      "evs-robotics": "EV & Energy",
      "science-space": "Space",
      startups: "Startups",
      cybersecurity: "Cybersecurity",
      gadgets: "Gadgets",
    }) as Record<string, string>
  )[id] ?? id;
export function mapStory(
  s: StorySummary &
    Partial<StoryDetail> & {
      media: StorySummary["media"] & {
        alternative_urls?: string[];
        generation_status?: string;
      };
      audio_url?: string;
      author?: string;
      is_ai_generated?: boolean;
    },
): Story {
  if (
    s?.status !== "published" ||
    !validSlug(s.slug) ||
    !validSlug(s.id) ||
    typeof s.headline !== "string" ||
    !s.headline.trim() ||
    typeof s.summary !== "string" ||
    !Number.isFinite(Date.parse(s.published_at))
  )
    throw new ApiError(422, "Invalid or unpublished article.");
  const m = s.media;
  const videos = [m?.video_url, ...(m?.alternative_urls ?? [])]
    .map((u) => safeUrl(u))
    .filter((u): u is string => !!u);
  const publisher = s.primary_source?.publisher || "News of Tech";
  const sourceUrl = safeUrl(s.primary_source?.url) ?? "";
  const sources = [
    ...(s.citations ?? []).map((c) => ({
      id: c.id,
      publisher: c.publisher,
      title: c.title,
      url: safeUrl(c.url) ?? "",
    })),
    { publisher, title: publisher, url: sourceUrl },
  ];
  const generated =
    m?.is_generated || m?.license_status === "ai_generated_labeled";
  return {
    id: s.id,
    slug: s.slug,
    headline: s.headline,
    summary: s.summary,
    category: category(s.primary_topic),
    categoryLabel: s.primary_topic,
    author: s.author || "",
    sourceName: publisher,
    sourceUrl,
    publishedAt: s.published_at,
    updatedAt: s.updated_at,
    readingTime: s.read_time_minutes + " min read",
    posterImageUrl: safeUrl(m?.poster_url) ?? "/press-512.png",
    motionVideoUrl: videos[0],
    alternativeVideos: videos.slice(1),
    generationStatus: m?.generation_status,
    mediaType: videos.length ? "video" : "image",
    mediaAlt: m?.alt_text,
    mediaAttribution: [
      generated ? "AI-generated illustration" : "",
      m?.caption || m?.provenance,
    ]
      .filter(Boolean)
      .join(" · "),
    mediaProvenance: m?.provenance,
    isAiGeneratedIllustration: generated,
    aiGenerated: s.is_ai_generated,
    quickRead: s.summary,
    quickReadFacts: s.key_facts ?? [],
    whyItMatters: s.why_it_matters,
    deepRead: s.explanation?.split(/\n+/).filter(Boolean) ?? [],
    sources: sources.filter(
      (v, i) => !v.url || sources.findIndex((a) => a.url === v.url) === i,
    ),
    tags: [...new Set([...(s.topic_tags ?? []), ...(s.companies ?? [])])],
    isFeatured: s.section === "lead",
    isEditorsPick: s.section === "editors_pick",
    isInDepth: s.section === "in_depth",
    isLivingVisual: s.section === "visual_brief" || !!videos.length,
    visualDuration: m?.duration_seconds ? m.duration_seconds + "s" : undefined,
    claims: s.claims,
    corrections: s.corrections,
    timeline: s.timeline
      ?.filter(
        (t) =>
          Number.isFinite(Date.parse(t.date)) &&
          Date.parse(t.date) <= Date.now(),
      )
      .map((t) => ({
        date: t.date,
        headline: t.label,
        description: t.detail,
        source: publisher,
        href: sourceUrl || "#sources",
      })),
    audioUrl: safeUrl(s.audio_url),
  };
}
export function collect(items: StorySummary[]) {
  const ids = new Set<string>(),
    slugs = new Set<string>();
  return items
    .filter(
      (s) =>
        s.status === "published" &&
        !ids.has(s.id) &&
        !slugs.has(s.slug) &&
        ids.add(s.id) &&
        slugs.add(s.slug),
    )
    .map((s) => mapStory(s));
}
export async function article(slug: string, signal?: AbortSignal) {
  if (!validSlug(slug)) throw new ApiError(404, "Article unavailable.");
  const d = await request<StoryDetailResponse>("/stories/" + slug, { signal });
  if (
    d.story?.status !== "published" ||
    (d.story.slug !== slug && d.story.id !== slug)
  )
    throw new ApiError(404, "Article unavailable.");
  return {
    story: mapStory(d.story),
    related: collect(d.related_stories ?? []).filter(
      (s) => s.id !== d.story.id,
    ),
  };
}
export async function search(
  q: string,
  topic: string,
  offset: number,
  signal?: AbortSignal,
) {
  const data = await request<SearchResponse>(
    "/search?" +
      new URLSearchParams({ q, topic, offset: String(offset), limit: "10" }),
    { signal },
  );
  return { items: collect(data.items), total: data.total };
}
async function personalized<T>(path: string, options: Options): Promise<T> {
  // The account route alone can attach a reader token. Public deployments without auth use FastAPI directly.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return request<T>(path, options);
  const timeout = AbortSignal.timeout(options.timeout ?? 12000);
  try {
    const response = await fetch("/api/reader", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "personalize",
        path,
        payload: options.body,
      }),
      signal: options.signal
        ? AbortSignal.any([timeout, options.signal])
        : timeout,
      cache: "no-store",
    });
    if (!response.ok)
      throw new ApiError(
        response.status,
        response.status === 401
          ? "Session expired. Sign in again."
          : "Edition unavailable. Please retry.",
      );
    return (await response.json()) as T;
  } catch (e) {
    if (timeout.aborted)
      throw new ApiError(408, "Edition timed out. Please retry.");
    if (options.signal?.aborted) throw new ApiError(499, "Request cancelled.");
    throw e;
  }
}
export async function interpret(prompt: string, signal: AbortSignal) {
  const d = await personalized<FeedInterpretResponse>("/feed/interpret", {
    body: { prompt, limit: 12 },
    timeout: 30000,
    signal,
  });
  if (typeof d.used_llm !== "boolean" || !Array.isArray(d.items))
    throw new ApiError(422, "Invalid edition response.");
  return { items: collect(d.items), llm: d.used_llm, filters: d.filters };
}
export async function feed(params: URLSearchParams, signal: AbortSignal) {
  const d = await personalized<FeedResponse>("/feed?" + params, { signal });
  return collect(d.items);
}
export interface Edition {
  STORIES: Story[];
  EXPLORE_TOPICS: TopicTile[];
  TRENDING_STORIES: TrendingItem[];
  BREAKING_NEWS: BreakingNewsItem[];
  date: string;
  generated: string;
  fallback: boolean;
  problem?: string;
}
export async function edition(): Promise<Edition> {
  const d = await request<EditionResponse>("/edition");
  const all = [
    ...(d.lead_story ? [d.lead_story] : []),
    ...d.editors_picks,
    ...d.visual_briefs,
    ...d.in_depth,
  ];
  const stories = collect(all);
  const recent = (date: string) =>
    Date.now() >= Date.parse(date) && Date.now() - Date.parse(date) < 86400000;
  return {
    STORIES: stories,
    date: d.edition_date,
    generated: d.generated_at,
    fallback: d.is_fallback,
    BREAKING_NEWS:
      d.is_fallback || !recent(d.generated_at)
        ? []
        : stories
            .filter(
              (s) =>
                recent(s.publishedAt) &&
                all.some((a) => a.id === s.id && a.is_breaking),
            )
            .map((s) => ({
              id: s.id,
              label: "Breaking",
              storyId: s.id,
              headline: s.headline,
              timestamp: s.publishedAt,
            })),
    TRENDING_STORIES: d.trending
      .filter((t) => validSlug(t.story_id))
      .map((t) => ({
        id: t.story_id,
        storyId: t.story_id,
        headline: t.headline,
        rank: t.rank,
        readingTime: t.read_time_minutes + " min read",
        categoryLabel: t.primary_topic,
      })),
    EXPLORE_TOPICS: d.topics
      .filter((t) => validSlug(t.slug))
      .map((t) => {
        const topicImages: Record<string, string> = {
          ai: "/images/topic-ai.jpg",
          startups: "/images/topic-startups.jpg",
          "ev-energy": "/images/topic-ev-v2.jpg",
          space: "/images/topic-space.jpg",
          gadgets: "/images/topic-gadgets-v2.jpg",
          cybersecurity: "/images/topic-cyber.jpg",
        };
        return {
          id: t.slug,
          slug: t.slug,
          title: t.name,
          subtitle: t.subtitle,
          description: t.subtitle,
          categoryId: category(t.name) as CategoryId,
          imageUrl:
            topicImages[t.slug] ??
            stories.find((s) => s.categoryLabel === t.name)?.posterImageUrl ??
            "/images/hero-ai.svg",
        };
      }),
  };
}
