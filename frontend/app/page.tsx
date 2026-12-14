"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchEditionStoriesForUI } from "@/lib/api";
import {
  BREAKING_NEWS,
  CATEGORIES,
  EXPLORE_TOPICS,
  PROMPT_SUGGESTIONS,
  STORIES,
  TRENDING_STORIES,
} from "@/lib/mock-news";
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
import { ArticlePreviewModal } from "@/components/ArticlePreviewModal";
import { SearchModal } from "@/components/SearchModal";

const STORAGE_KEY = "not_saved_stories";

export default function HomePage() {
  const [stories, setStories] = useState<Story[]>(STORIES);
  const [editionRegion, setEditionRegion] =
    useState<EditionRegion>("Global Edition");
  const [activeCategory, setActiveCategory] =
    useState<CategoryId>("todays-edition");
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedStory, setSelectedStory] = useState<{
    story: Story;
    mode: "quick" | "deep";
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchEditionStoriesForUI().then(({ stories: loaded }) => {
      if (active && loaded.length > 0) {
        setStories(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openStoryById = (storyId: string) => {
    const found = stories.find((s) => s.id === storyId);
    if (found) setSelectedStory({ story: found, mode: "quick" });
  };

  const filteredStories = useMemo(() => {
    if (activeCategory === "todays-edition") return stories;
    if (activeCategory === "my-feed") {
      return stories.filter((s) => savedIds.includes(s.id));
    }
    return stories.filter((s) => s.category === activeCategory);
  }, [activeCategory, savedIds, stories]);

  const featuredStory =
    filteredStories.find((s) => s.isFeatured) ?? filteredStories[0] ?? stories[0];
  const supportingStories = filteredStories
    .filter((s) => s.id !== featuredStory?.id)
    .slice(0, 2);
  const editorsPicks = stories.filter((s) => s.isEditorsPick).slice(0, 3);
  const livingVisuals = stories.filter((s) => s.isLivingVisual).slice(0, 3);
  const inDepthStories = stories.filter((s) => s.isInDepth).slice(0, 3);

  const handleSelectTopic = (categoryId: CategoryId) => {
    setActiveCategory(categoryId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Section A: Utility Header */}
      <UtilityBar
        editionDate="Sat, Dec 12, 2026"
        editionRegion={editionRegion}
        onEditionChange={setEditionRegion}
        savedCount={savedIds.length}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSaved={() => setActiveCategory("my-feed")}
      />

      {/* Section B: Newspaper Masthead */}
      <Masthead editionRegion={editionRegion} />

      {/* Section C: Category Navigation */}
      <CategoryNavigation
        categories={CATEGORIES}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {/* Section D: Breaking News Ticker */}
      <BreakingNewsTicker
        items={BREAKING_NEWS}
        onSelectStory={openStoryById}
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6">
        {activeCategory === "my-feed" && savedIds.length === 0 ? (
          <section className="my-12 border border-divider bg-paper-secondary/40 p-8 text-center">
            <h2 className="font-serif text-2xl font-bold text-ink">
              Your Saved Feed is Empty
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
              Bookmark any story across Today&apos;s Edition to build your
              personal reading list. Saved items are stored locally in your
              browser.
            </p>
            <button
              type="button"
              onClick={() => setActiveCategory("todays-edition")}
              className="mt-4 bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-accent transition-colors cursor-pointer"
            >
              Browse Today&apos;s Edition
            </button>
          </section>
        ) : (
          /* Section E: Main Editorial Hero */
          <EditorialHero
            featured={featuredStory}
            supporting={supportingStories}
            editorsPicks={editorsPicks}
            savedIds={savedIds}
            onToggleSave={toggleSave}
            onSelectStory={(story) =>
              setSelectedStory({ story, mode: "quick" })
            }
          />
        )}

        {/* Section F: AI News Desk */}
        <AINewsDesk
          suggestions={PROMPT_SUGGESTIONS}
          stories={stories}
          onSelectStory={(story) => setSelectedStory({ story, mode: "quick" })}
        />

        {/* Section G: Living Visuals */}
        <VisualBriefs
          stories={livingVisuals}
          savedIds={savedIds}
          onToggleSave={toggleSave}
          onSelectStory={(story) => setSelectedStory({ story, mode: "quick" })}
        />

        {/* Section H & I: In-Depth Stories + Trending Technology */}
        <section className="grid grid-cols-1 gap-8 border-b border-divider py-8 lg:grid-cols-12 lg:gap-0">
          <div className="lg:col-span-8 lg:border-r lg:border-divider lg:pr-8">
            <InDepthStories
              stories={inDepthStories}
              onSelectStory={(story, mode = "deep") =>
                setSelectedStory({ story, mode })
              }
            />
          </div>
          <div className="lg:col-span-4 lg:pl-8">
            <TrendingStories
              items={TRENDING_STORIES}
              onSelectStory={openStoryById}
            />
          </div>
        </section>

        {/* Section J: Explore Topics */}
        <ExploreTopics
          topics={EXPLORE_TOPICS}
          onSelectTopic={handleSelectTopic}
        />
      </main>

      {/* Section K: Footer */}
      <Footer />

      {/* Modals */}
      <SearchModal
        isOpen={searchOpen}
        stories={stories}
        onClose={() => setSearchOpen(false)}
        onSelectStory={(story) => setSelectedStory({ story, mode: "quick" })}
      />

      <ArticlePreviewModal
        story={selectedStory?.story ?? null}
        initialMode={selectedStory?.mode ?? "quick"}
        isSaved={
          selectedStory ? savedIds.includes(selectedStory.story.id) : false
        }
        onToggleSave={toggleSave}
        onClose={() => setSelectedStory(null)}
      />
    </div>
  );
}
