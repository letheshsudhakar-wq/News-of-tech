"use client";

import { useRouter } from "next/navigation";
import { useSavedStories } from "@/lib/storage";
import {
  article,
  demo,
  search,
  message,
  topicName,
} from "@/lib/integration/api";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, PROMPT_SUGGESTIONS } from "@/lib/navigation";
import { useEdition } from "@/components/EditionProvider";
import { CategoryId, EditionRegion, Story } from "@/lib/types";
import { UtilityBar } from "@/components/UtilityBar";
import { Masthead } from "@/components/Masthead";
import { CategoryNavigation } from "@/components/CategoryNavigation";
import { BreakingNewsTicker } from "@/components/BreakingNewsTicker";
import { EditorialHero } from "@/components/EditorialHero";
import { AINewsDesk } from "@/components/AINewsDesk";
import { VisualBriefs } from "@/components/VisualBriefs";
import { InDepthStories } from "@/components/InDepthStories";
import { TrendingStories } from "@/components/TrendingStories";
import { ExploreTopics } from "@/components/ExploreTopics";
import { Footer } from "@/components/Footer";
import dynamic from "next/dynamic";
const ArticlePreviewModal = dynamic(() =>
  import("@/components/ArticlePreviewModal").then((m) => m.ArticlePreviewModal),
);
const SearchModal = dynamic(
  () => import("@/components/SearchModal").then((m) => m.SearchModal),
  {
    loading: () => (
      <p role="status" className="fixed top-4 left-4 bg-paper p-3">
        Opening search…
      </p>
    ),
  },
);

export default function HomePage() {
  const { STORIES, EXPLORE_TOPICS, BREAKING_NEWS, TRENDING_STORIES, date } =
    useEdition();
  const [editionRegion, setEditionRegion] =
    useState<EditionRegion>("Global Edition");
  const [activeCategory, setActiveCategory] =
    useState<CategoryId>("todays-edition");
  const { savedIds, toggleSave } = useSavedStories();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedStory, setSelectedStory] = useState<{
    story: Story;
    mode: "quick" | "deep";
  } | null>(null);

  const openStoryById = (storyId: string) => {
    const found = STORIES.find((s) => s.id === storyId);
    if (found) router.push("/article/" + found.slug);
    else
      article(storyId)
        .then(({ story }) => router.push("/article/" + story.slug))
        .catch(() => router.push("/article/" + storyId));
  };

  const [latest, setLatest] = useState<{
    items: Story[];
    total: number;
    error?: string;
    offset: number;
  }>();
  const [offset, move] = useState(0);
  useEffect(() => {
    if (demo) return;
    const c = new AbortController();
    search(
      "",
      activeCategory === "todays-edition" ? "" : topicName(activeCategory),
      offset,
      c.signal,
    )
      .then((data) => {
        if (!c.signal.aborted) setLatest({ ...data, offset });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setLatest({ offset, items: [], total: 0, error: message(e) });
      });
    return () => c.abort();
  }, [offset, activeCategory]);
  const filteredStories = useMemo(() => {
    if (activeCategory === "todays-edition") return STORIES;
    if (activeCategory === "my-feed") {
      return STORIES.filter((s) => savedIds.includes(s.id));
    }
    return [
      ...STORIES,
      ...(latest?.items ?? []).filter(
        (s) => !STORIES.some((a) => a.id === s.id),
      ),
    ].filter((s) => s.category === activeCategory);
  }, [activeCategory, savedIds, STORIES, latest]);

  const featuredStory =
    filteredStories.find((s) => s.isFeatured) ?? filteredStories[0];
  const supportingStories = filteredStories
    .filter((s) => s.id !== featuredStory?.id && !s.isEditorsPick)
    .sort((a, b) => Number(!!a.isLivingVisual) - Number(!!b.isLivingVisual))
    .slice(0, 2);
  const editorsPicks = STORIES.filter(
    (s) => s.isEditorsPick && s.id !== featuredStory?.id,
  ).slice(0, 3);
  const livingVisuals = STORIES.filter((s) => s.isLivingVisual).slice(0, 3);
  const inDepthStories = STORIES.filter((s) => s.isInDepth).slice(0, 3);

  return (
    <div className="min-h-screen bg-transparent text-ink">
      {/* Section A: Utility Header */}
      <UtilityBar
        editionDate={date}
        editionRegion={editionRegion}
        onEditionChange={setEditionRegion}
        savedCount={savedIds.length}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSaved={() => router.push("/saved")}
      />

      {/* Section B: Newspaper Masthead */}
      <Masthead editionRegion={editionRegion} />

      {/* Section C: Category Navigation */}
      <CategoryNavigation
        categories={CATEGORIES}
        activeCategory={activeCategory}
        onSelectCategory={(id) => {
          if (id === "my-feed") router.push("/my-feed");
          else {
            move(0);
            setLatest(undefined);
            setActiveCategory(id);
          }
        }}
        onTellUsClick={() => {
          const el = document.getElementById("ai-news-desk");
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
          const input = document.getElementById("ai-desk-input") as HTMLInputElement | null;
          if (input) setTimeout(() => input.focus(), 250);
        }}
      />

      {/* Section D: Breaking News Ticker */}
      <BreakingNewsTicker items={BREAKING_NEWS} onSelectStory={openStoryById} />

      <main className="mx-auto max-w-7xl px-4 sm:px-6">
        {!featuredStory ? (
          <p className="py-8" role="status">
            No published stories in this selection.
          </p>
        ) : (
          <EditorialHero
            featured={featuredStory}
            supporting={supportingStories}
            editorsPicks={editorsPicks}
            savedIds={savedIds}
            onToggleSave={toggleSave}
            onSelectStory={(story) => router.push("/article/" + story.slug)}
          />
        )}

        {/* Section F: AI News Desk */}
        <AINewsDesk
          suggestions={PROMPT_SUGGESTIONS}
          stories={STORIES}
          onSelectStory={(story) => router.push("/article/" + story.slug)}
        />

        {/* Section G, H & I: Visual Brief + In-Depth Stories + Trending Now (Figure 1 3-column showcase) */}
        <section className="grid grid-cols-1 gap-7 border-b border-divider py-7 lg:grid-cols-12 lg:gap-0">
          <div className="lg:col-span-4 lg:pr-6">
            <VisualBriefs
              stories={livingVisuals}
              savedIds={savedIds}
              onToggleSave={toggleSave}
              onSelectStory={(story) => router.push("/article/" + story.slug)}
            />
          </div>
          <div className="lg:col-span-4 lg:border-x lg:border-divider lg:px-6">
            <InDepthStories
              stories={inDepthStories}
              onSelectStory={(story, mode = "deep") =>
                demo
                  ? setSelectedStory({ story, mode })
                  : router.push(
                      "/article/" +
                        story.slug +
                        (mode === "quick" ? "#quick" : ""),
                    )
              }
            />
          </div>
          <div className="lg:col-span-4 lg:pl-6">
            <TrendingStories
              items={TRENDING_STORIES}
              onSelectStory={openStoryById}
            />
          </div>
        </section>

        {!demo && (
          <section className="desk py-6 border-b border-divider">
            <h2>Latest reports</h2>
            {latest?.offset !== offset ? (
              <p role="status">Loading reports…</p>
            ) : (
              <>
                {latest.error ||
                  (!latest.total
                    ? "No published reports available."
                    : latest.items.every((s) =>
                          STORIES.some((a) => a.id === s.id),
                        )
                      ? "These reports appear in the edition above."
                      : null)}
                {latest.items
                  .filter((s) => !STORIES.some((a) => a.id === s.id))
                  .map((s) => (
                    <p key={s.id}>
                      <Link href={"/article/" + s.slug}>{s.headline}</Link> ·{" "}
                      {s.publishedAt}
                    </p>
                  ))}
                {offset > 0 && (
                  <button onClick={() => move(offset - 10)}>Previous</button>
                )}
                {latest.total > offset + 10 && (
                  <button onClick={() => move(offset + 10)}>Next</button>
                )}
              </>
            )}
          </section>
        )}
        {/* Section J: Explore Topics */}
        <ExploreTopics topics={EXPLORE_TOPICS} />
      </main>

      {/* Section K: Footer */}
      <Footer />

      {/* Modals */}
      {searchOpen && (
        <SearchModal
          isOpen={searchOpen}
          stories={STORIES}
          onClose={() => setSearchOpen(false)}
          onSelectStory={(story) => router.push("/article/" + story.slug)}
        />
      )}

      {selectedStory && (
        <ArticlePreviewModal
          key={selectedStory?.story.id}
          story={selectedStory?.story ?? null}
          initialMode={selectedStory?.mode ?? "quick"}
          isSaved={
            selectedStory ? savedIds.includes(selectedStory.story.id) : false
          }
          onToggleSave={toggleSave}
          onClose={() => setSelectedStory(null)}
        />
      )}
    </div>
  );
}
