"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X, History } from "lucide-react";
import { Story } from "@/lib/types";
import { searchStoriesForUI } from "@/lib/api";
import { SEARCH_HISTORY_KEY, useLocalHistory } from "@/lib/storage";

interface SearchModalProps {
  isOpen: boolean;
  stories: Story[];
  onClose: () => void;
  onSelectStory?: (story: Story) => void;
}

export function SearchModal({
  isOpen,
  stories,
  onClose,
}: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [remoteSearch, setRemoteSearch] = useState<{
    query: string;
    items: Story[];
  } | null>(null);
  const { history, addHistory, clearHistory } = useLocalHistory(
    SEARCH_HISTORY_KEY,
    5
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || !trimmed) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      searchStoriesForUI(trimmed, stories).then((matched) => {
        if (active) setRemoteSearch({ query: trimmed, items: matched });
      });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query, stories]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const results = q
    ? (remoteSearch && remoteSearch.query === query.trim()
        ? remoteSearch.items
        : null) ??
      stories.filter(
        (s) =>
          s.headline.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.categoryLabel.toLowerCase().includes(q) ||
          s.sourceName.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
      )
    : stories.slice(0, 4);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search stories"
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/60 p-4 pt-16 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl border border-ink bg-paper p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-divider pb-3">
          <Search className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines, topics, or tags (mock data)..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-sm p-1 text-ink-muted hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {history.length > 0 && !q && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-divider pb-3 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1 font-medium">
              <History className="h-3 w-3" aria-hidden="true" />
              Recent:
            </span>
            {history.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(item)}
                className="underline decoration-divider hover:text-ink cursor-pointer"
              >
                {item}
              </button>
            ))}
            <button
              type="button"
              onClick={clearHistory}
              className="ml-auto hover:text-ink cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        <div className="mt-4 max-h-80 divide-y divide-divider overflow-y-auto">
          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">
              No demo stories match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((story) => (
              <Link
                key={story.id}
                href={`/article/${story.slug}`}
                onClick={() => {
                  if (q) addHistory(query.trim());
                  onClose();
                }}
                className="block w-full px-2 py-3 text-left transition-colors hover:bg-paper-secondary/50"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                  {story.categoryLabel}
                </span>
                <h3 className="mt-0.5 font-serif text-base font-bold text-ink">
                  {story.headline}
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  {story.readingTime} · {story.sourceName}
                </p>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
