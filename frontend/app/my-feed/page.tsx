"use client";

import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { CATEGORIES, PROMPT_SUGGESTIONS, STORIES } from "@/lib/mock-news";
import { useSavedStories, useUserPreferences } from "@/lib/storage";
import { ReadingDepthPreference, TimeRangePreference } from "@/lib/types";
import { AINewsDesk } from "@/components/AINewsDesk";
import { LivingVisualCard } from "@/components/LivingVisualCard";
import { SaveButton } from "@/components/SaveButton";

const TOPIC_OPTIONS = CATEGORIES.filter(
  (c) => c.id !== "todays-edition" && c.id !== "my-feed"
);

export default function MyFeedPage() {
  const { savedIds, toggleSave } = useSavedStories();
  const {
    preferences,
    savePrefs,
    toggleFollowTopic,
    toggleExcludeTopic,
    resetPreferences,
  } = useUserPreferences();

  const personalizedStories = STORIES.filter((story) => {
    if (preferences.excludedTopics.includes(story.category)) return false;
    if (preferences.followedTopics.length === 0) return true;
    return preferences.followedTopics.includes(story.category);
  });

  const leadStory = personalizedStories[0] ?? STORIES[0];
  const recommended = personalizedStories.slice(1);
  const livingVisuals = STORIES.filter((s) => s.isLivingVisual).slice(0, 3);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-divider bg-paper/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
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
            href="/saved"
            className="text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            Saved ({savedIds.length})
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Personalized Edition · Demo
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
              My Feed
            </h1>
          </div>
          <button
            type="button"
            onClick={resetPreferences}
            className="inline-flex items-center gap-1.5 border border-divider px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Personalization</span>
          </button>
        </div>

        {/* AI News Desk Prompt Bar */}
        <AINewsDesk suggestions={PROMPT_SUGGESTIONS} stories={STORIES} />

        {/* Preferences Controls */}
        <section
          aria-label="Topic and Reading Preferences"
          className="mb-8 border border-divider bg-paper-secondary/30 p-5"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="md:col-span-8">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Follow &amp; Exclude Topics
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {TOPIC_OPTIONS.map((topic) => {
                  const isFollowed = preferences.followedTopics.includes(
                    topic.id
                  );
                  const isExcluded = preferences.excludedTopics.includes(
                    topic.id
                  );
                  return (
                    <div
                      key={topic.id}
                      className="inline-flex items-center border border-divider bg-paper text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => toggleFollowTopic(topic.id)}
                        className={`px-2.5 py-1.5 font-medium cursor-pointer ${
                          isFollowed
                            ? "bg-ink text-paper"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {isFollowed ? "✓ " : "+ "}
                        {topic.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExcludeTopic(topic.id)}
                        title={`Exclude ${topic.label}`}
                        className={`border-l border-divider px-2 py-1.5 text-[11px] cursor-pointer ${
                          isExcluded
                            ? "bg-accent text-paper"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {isExcluded ? "Excluded" : "Mute"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 md:col-span-4">
              <div>
                <label
                  htmlFor="depth-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink"
                >
                  Reading Depth
                </label>
                <select
                  id="depth-select"
                  value={preferences.readingDepth}
                  onChange={(e) =>
                    savePrefs({
                      ...preferences,
                      readingDepth: e.target.value as ReadingDepthPreference,
                    })
                  }
                  className="mt-1.5 w-full border border-divider bg-paper px-3 py-1.5 text-xs text-ink"
                >
                  <option value="quick">Quick Read (Briefings)</option>
                  <option value="balanced">Balanced</option>
                  <option value="deep">Deep Read (Long-Form)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="time-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-ink"
                >
                  Time Range
                </label>
                <select
                  id="time-select"
                  value={preferences.timeRange}
                  onChange={(e) =>
                    savePrefs({
                      ...preferences,
                      timeRange: e.target.value as TimeRangePreference,
                    })
                  }
                  className="mt-1.5 w-full border border-divider bg-paper px-3 py-1.5 text-xs text-ink"
                >
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Past 7 Days</option>
                  <option value="30d">Past 30 Days</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Personalized Lead Story */}
        <section aria-label="Personalized Lead Story" className="border-b border-divider pb-8">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            Lead for You · {leadStory.categoryLabel}
          </span>
          <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <Link href={`/article/${leadStory.slug}`} className="group max-w-3xl">
              <h2 className="font-serif text-3xl font-bold leading-tight text-ink group-hover:text-accent">
                {leadStory.headline}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {leadStory.summary}
              </p>
            </Link>
            <SaveButton
              isSaved={savedIds.includes(leadStory.id)}
              onToggle={() => toggleSave(leadStory.id)}
              label={leadStory.headline}
            />
          </div>
        </section>

        {/* Recommended Stories */}
        <section aria-label="Recommended Stories" className="py-8">
          <h2 className="font-serif text-2xl font-bold text-ink">
            Recommended in Your Edition
          </h2>
          {recommended.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              No stories match your current topic filters. Try following more
              topics above.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
              {recommended.map((story) => (
                <article
                  key={story.id}
                  className="flex flex-col justify-between border border-divider bg-paper p-4"
                >
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {story.categoryLabel}
                    </span>
                    <Link href={`/article/${story.slug}`}>
                      <h3 className="mt-1 font-serif text-lg font-bold leading-snug text-ink hover:text-accent">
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
              ))}
            </div>
          )}
        </section>

        {/* Living Visuals */}
        <section aria-label="Living Visuals" className="border-t border-divider pt-8">
          <h2 className="mb-5 font-serif text-2xl font-bold text-ink">
            Living Visuals
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {livingVisuals.map((story) => (
              <LivingVisualCard
                key={story.id}
                story={story}
                isSaved={savedIds.includes(story.id)}
                onToggleSave={toggleSave}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
