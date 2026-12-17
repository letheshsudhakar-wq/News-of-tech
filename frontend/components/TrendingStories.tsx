"use client";

import { ArrowUpRight, TrendingUp } from "lucide-react";
import { TrendingItem } from "@/lib/types";

interface TrendingStoriesProps {
  items: TrendingItem[];
  onSelectStory: (storyId: string) => void;
}

export function TrendingStories({
  items,
  onSelectStory,
}: TrendingStoriesProps) {
  return (
    <aside aria-label="Trending Technology" className="py-1">
      <div className="flex items-center gap-2 border-b border-ink pb-1.5">
        <TrendingUp className="h-4 w-4 text-ink" aria-hidden="true" />
        <h2 className="font-serif text-2xl font-bold italic text-ink">
          Trending Now
        </h2>
      </div>

      <ol className="divide-y divide-divider">
        {items.slice(0, 5).map((item) => (
          <li key={item.id} className="py-3 first:pt-3.5 last:pb-0">
            <button
              type="button"
              onClick={() => onSelectStory(item.storyId)}
              className="group flex w-full items-start gap-3 text-left cursor-pointer"
            >
              <span className="font-serif text-lg font-medium tabular-nums text-ink-muted group-hover:text-accent">
                {String(item.rank).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-serif text-sm font-bold leading-snug text-ink transition-colors group-hover:text-accent">
                  {item.headline}
                </h3>
              </div>
              <ArrowUpRight
                className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-accent"
                aria-hidden="true"
              />
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}
