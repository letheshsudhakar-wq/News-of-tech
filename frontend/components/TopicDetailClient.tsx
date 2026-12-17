"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEdition } from "./EditionProvider";
import { useSavedStories, useUserPreferences } from "@/lib/storage";
import { SaveButton } from "@/components/SaveButton";
import { LivingVisualCard } from "@/components/LivingVisualCard";

interface TopicDetailClientProps {
  slug: string;
}

export function TopicDetailClient({ slug }: TopicDetailClientProps) {
  const { STORIES, EXPLORE_TOPICS } = useEdition();
  const { savedIds, toggleSave } = useSavedStories();
  const { preferences, toggleFollowTopic } = useUserPreferences();

  const topic = EXPLORE_TOPICS.find(
    (t) => t.slug === slug || t.categoryId === slug,
  );
  if (!topic)
    return <Link href="/topics">Topic unavailable · Browse topics</Link>;

  const topicStories = STORIES.filter((s) => s.category === topic.categoryId);
  const displayStories = topicStories;
  const isFollowed = preferences.followedTopics.includes(topic.categoryId);

  return (
    <div className="min-h-screen bg-transparent text-ink">
      <header className="border-b border-divider bg-transparent">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/topics"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Topics</span>
          </Link>
          <Link
            href="/"
            className="text-2xl text-ink"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            News of Tech
          </Link>
          <Link
            href="/saved"
            className="text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            Saved ({savedIds.length})
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Topic Desk
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              {topic.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted">
              {topic.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => toggleFollowTopic(topic.categoryId)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              isFollowed
                ? "bg-ink text-paper"
                : "border border-ink bg-paper text-ink hover:bg-paper-secondary"
            }`}
          >
            {isFollowed ? "Following Topic ✓" : "+ Follow Topic"}
          </button>
        </div>

        <section className="py-8">
          <h2 className="mb-5 font-serif text-2xl font-bold text-ink">
            Latest in {topic.title}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {!displayStories.length && <p>No reports available.</p>}
            {displayStories.map((story) =>
              story.isLivingVisual ? (
                <LivingVisualCard
                  key={story.id}
                  story={story}
                  isSaved={savedIds.includes(story.id)}
                  onToggleSave={toggleSave}
                />
              ) : (
                <article
                  key={story.id}
                  className="flex flex-col justify-between border border-divider bg-paper p-5"
                >
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {story.categoryLabel}
                    </span>
                    <Link href={`/article/${story.slug}`}>
                      <h3 className="mt-1 font-serif text-xl font-bold leading-snug text-ink hover:text-accent">
                        {story.headline}
                      </h3>
                    </Link>
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      {story.summary}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-divider pt-3 text-xs text-ink-muted">
                    <span>{story.readingTime}</span>
                    <SaveButton
                      isSaved={savedIds.includes(story.id)}
                      onToggle={() => toggleSave(story.id)}
                      label={story.headline}
                      compact
                    />
                  </div>
                </article>
              ),
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
