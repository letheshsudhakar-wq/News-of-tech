"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, SlidersHorizontal, Sparkles } from "lucide-react";
import { CategoryId, CategoryItem } from "@/lib/types";

interface CategoryNavigationProps {
  categories: CategoryItem[];
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  onTellUsClick?: () => void;
}

export function CategoryNavigation({
  categories,
  activeCategory,
  onSelectCategory,
  onTellUsClick,
}: CategoryNavigationProps) {
  const [topicsOpen, setTopicsOpen] = useState(false);

  const topicItems = categories.filter(
    (c) => c.id !== "todays-edition" && c.id !== "my-feed",
  );

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <nav
      aria-label="Primary news categories"
      className="relative border-b border-divider bg-transparent"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <ul className="no-scrollbar flex items-center gap-1 overflow-x-auto sm:gap-2">
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setTopicsOpen(false);
                onSelectCategory("todays-edition");
              }}
              aria-current={activeCategory === "todays-edition" ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-[13px] ${
                activeCategory === "todays-edition"
                  ? "bg-ink text-paper"
                  : "text-ink-muted hover:bg-paper-secondary hover:text-ink"
              }`}
            >
              Home
            </button>
          </li>

          <li className="shrink-0">
            <button
              type="button"
              onClick={() => onSelectCategory("my-feed")}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-[13px] ${
                activeCategory === "my-feed"
                  ? "bg-ink text-paper"
                  : "text-ink-muted hover:bg-paper-secondary hover:text-ink"
              }`}
            >
              My Feed
            </button>
          </li>

          <li className="shrink-0">
            <Link
              href="/topics"
              className="inline-block rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink sm:text-[13px]"
            >
              Explore
            </Link>
          </li>

          <li className="shrink-0">
            <button
              type="button"
              onClick={() => setTopicsOpen((v) => !v)}
              aria-expanded={topicsOpen}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-[13px] ${
                activeCategory !== "todays-edition" && activeCategory !== "my-feed"
                  ? "bg-ink text-paper"
                  : "text-ink-muted hover:bg-paper-secondary hover:text-ink"
              }`}
            >
              <span>Topics</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>

          <li className="shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection("ai-news-desk")}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer sm:text-[13px]"
            >
              <span>AI Desk</span>
              <Sparkles className="h-3 w-3 text-accent" aria-hidden="true" />
            </button>
          </li>

          <li className="shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection("visual-briefs")}
              className="rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer sm:text-[13px]"
            >
              Visual Briefs
            </button>
          </li>

          <li className="hidden shrink-0 md:block">
            <Link
              href="/briefing"
              className="inline-block rounded-full px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink sm:text-[13px]"
            >
              Briefing
            </Link>
          </li>
        </ul>

        <button
          type="button"
          onClick={() => {
            if (onTellUsClick) onTellUsClick();
            else scrollToSection("ai-news-desk");
          }}
          className="hidden shrink-0 items-center gap-2 rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-paper transition-colors hover:bg-accent cursor-pointer md:inline-flex"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tell us what you want to read</span>
        </button>
      </div>

      {/* Expandable Topic Pills Bar */}
      {topicsOpen && (
        <div className="border-t border-divider bg-paper-secondary/45">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
            {topicItems.map((cat) => {
              const isActive = cat.id === activeCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    setTopicsOpen(false);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "border-ink bg-ink text-paper"
                      : "border-divider bg-paper text-ink hover:border-ink"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );
}
