"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BreakingNewsItem } from "@/lib/types";

interface BreakingNewsTickerProps {
  items: BreakingNewsItem[];
  onSelectStory: (storyId: string) => void;
}

export function BreakingNewsTicker({
  items,
  onSelectStory,
}: BreakingNewsTickerProps) {
  const [index, setIndex] = useState(0);

  if (items.length === 0) return null;
  const current = items[index % items.length];

  const prev = () =>
    setIndex((i) => (i - 1 + items.length) % items.length);
  const next = () => setIndex((i) => (i + 1) % items.length);

  return (
    <div className="border-b border-divider bg-paper-secondary/60">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 rounded-sm bg-ink px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-paper">
            {current.label}
          </span>
          <button
            type="button"
            onClick={() => onSelectStory(current.storyId)}
            className="truncate text-left text-xs font-medium text-ink hover:text-accent hover:underline cursor-pointer sm:text-sm"
          >
            {current.headline}
          </button>
          <span className="hidden shrink-0 text-[11px] text-ink-muted md:inline">
            · {current.timestamp}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous brief"
            className="rounded-sm p-1 text-ink-muted hover:bg-paper hover:text-ink cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="text-[11px] tabular-nums text-ink-muted">
            {index + 1}/{items.length}
          </span>
          <button
            type="button"
            onClick={next}
            aria-label="Next brief"
            className="rounded-sm p-1 text-ink-muted hover:bg-paper hover:text-ink cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
