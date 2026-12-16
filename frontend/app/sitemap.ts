import type { MetadataRoute } from "next";
import { origin } from "@/lib/server-news";
import { demo, edition } from "@/lib/integration/api";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!origin || demo) return [];
  const pages = ["/", "/topics", "/briefing", "/compare"].map((path) => ({
    url: origin + path,
  }));
  try {
    const data = await edition();
    return [
      ...pages,
      ...data.STORIES.map((s) => ({
        url: origin + "/article/" + s.slug,
        lastModified: s.updatedAt || s.publishedAt,
      })),
      ...data.EXPLORE_TOPICS.map((t) => ({
        url: origin + "/topics/" + t.slug,
      })),
    ];
  } catch {
    return pages;
  }
}
