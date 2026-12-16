import { cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  demo,
  site,
  safeUrl,
  article,
  edition,
  message,
  ApiError,
  type Edition,
} from "./integration/api";
import {
  STORIES,
  EXPLORE_TOPICS,
  TRENDING_STORIES,
  BREAKING_NEWS,
} from "./mock-news";
export const origin = safeUrl(site) ? new URL(site).origin : "";
export function pageMeta(
  title: string,
  path: string,
  personal = false,
): Metadata {
  const url = origin ? origin + path : undefined;
  return {
    title: title + " | News of Tech",
    robots: { index: !!origin && !personal && !demo, follow: !personal },
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      title,
      url,
      siteName: "News of Tech",
      images: origin ? [origin + "/press-512.png"] : [],
    },
  };
}
export const getEdition = cache(async (): Promise<Edition> => {
  if (demo)
    return {
      STORIES,
      EXPLORE_TOPICS,
      TRENDING_STORIES,
      BREAKING_NEWS,
      date: "Sat, Dec 12, 2026",
      generated: "",
      fallback: false,
    };
  await connection();
  try {
    return await edition();
  } catch (e) {
    return {
      STORIES: [],
      EXPLORE_TOPICS: [],
      TRENDING_STORIES: [],
      BREAKING_NEWS: [],
      date: "Edition unavailable",
      generated: "",
      fallback: false,
      problem: message(e),
    };
  }
});
export const getArticle = cache(async (slug: string) => {
  if (demo) {
    const story = STORIES.find((s) => s.slug === slug);
    if (!story) notFound();
    return { story, related: STORIES.filter((s) => s.id !== story.id) };
  }
  await connection();
  try {
    return await article(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    return null;
  }
});
