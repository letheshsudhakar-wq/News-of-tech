"use client";

import { GuestEditions } from "@/components/GuestEditions";
import { article, demo } from "@/lib/integration/api";
import type { Story } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search, Trash2 } from "lucide-react";
import { CATEGORIES } from "@/lib/navigation";
import { useEdition } from "@/components/EditionProvider";
import { useSavedStories } from "@/lib/storage";

export default function SavedPage() {
  const { STORIES: current } = useEdition();
  const { savedIds, toggleSave } = useSavedStories();
  const [query, setQuery] = useState("");
  const [topicFilter, setTopicFilter] = useState("all");

  const [more, setMore] = useState<Story[]>([]);
  const [failed, report] = useState<string[]>([]);
  useEffect(() => {
    if (demo) return;
    const c = new AbortController();
    async function read() {
      const extra: Story[] = [],
        missing: string[] = [];
      for (const id of savedIds.filter(
        (id) => !current.some((s) => s.id === id),
      )) {
        if (c.signal.aborted) return;
        try {
          extra.push((await article(id, c.signal)).story);
        } catch {
          missing.push(id);
        }
      }
      if (!c.signal.aborted) {
        setMore(extra);
        report(missing);
      }
    }
    read();
    return () => c.abort();
  }, [savedIds, current]);
  const STORIES = useMemo(() => [...current, ...more], [current, more]);
  const savedStories = useMemo(() => {
    const ordered = savedIds
      .map((id) => STORIES.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    return ordered.filter((story) => {
      const matchesTopic =
        topicFilter === "all" || story.category === topicFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        story.headline.toLowerCase().includes(q) ||
        story.summary.toLowerCase().includes(q);
      return matchesTopic && matchesQuery;
    });
  }, [savedIds, query, topicFilter, STORIES]);

  return (
    <div className="min-h-screen bg-transparent text-ink">
      <header className="border-b border-divider bg-transparent">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Today&apos;s Edition</span>
          </Link>
          <Link
            href="/"
            className="text-2xl text-ink"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            News of Tech
          </Link>
          <Link
            href="/my-feed"
            className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline"
          >
            My Feed
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Reading list · This device
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              Saved Articles ({savedIds.length})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search saved..."
                className="border border-divider bg-paper py-1.5 pl-8 pr-3 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              aria-label="Filter saved articles by topic"
              className="border border-divider bg-paper px-3 py-1.5 text-xs text-ink"
            >
              <option value="all">All Topics</option>
              {CATEGORIES.filter(
                (c) => c.id !== "todays-edition" && c.id !== "my-feed",
              ).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <GuestEditions />
        {failed.map((id) => (
          <p key={id}>
            Saved article unavailable.{" "}
            <button className="underline" onClick={() => toggleSave(id)}>
              Remove bookmark
            </button>
          </p>
        ))}
        {savedStories.length === 0 ? (
          <div className="my-12 border border-divider bg-paper-secondary/40 p-10 text-center">
            <h2 className="font-serif text-2xl font-bold text-ink">
              {savedIds.length === 0
                ? "No Saved Articles Yet"
                : "No Matching Saved Articles"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
              {savedIds.length === 0
                ? "Bookmark any story across News of Tech to read it later."
                : "Try clearing your search or topic filter."}
            </p>
            <Link
              href="/"
              className="mt-5 inline-block bg-ink px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-accent transition-colors"
            >
              Browse Today&apos;s Edition
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {savedStories.map((story) => (
              <article
                key={story.id}
                className="flex flex-col justify-between border border-divider bg-paper p-5"
              >
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                    {story.categoryLabel}
                  </span>
                  <Link href={`/article/${story.slug}`}>
                    <h2 className="mt-1 font-serif text-xl font-bold leading-snug text-ink hover:text-accent">
                      {story.headline}
                    </h2>
                  </Link>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    {story.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-divider pt-3 text-xs">
                  <Link
                    href={`/article/${story.slug}`}
                    className="font-semibold text-accent hover:underline"
                  >
                    Continue Reading →
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleSave(story.id)}
                    className="inline-flex items-center gap-1 text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
