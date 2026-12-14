"use client";

import { ArrowUpRight } from "lucide-react";
import { TrendingItem } from "@/lib/types";
import { SectionHeading } from "./SectionHeading";

interface TrendingStoriesProps {
  items: TrendingItem[];
  onSelectStory: (storyId: string) => void;
}

export function TrendingStories({
  items,
  onSelectStory,
}: TrendingStoriesProps) {
  return (
    <aside aria-label="Trending Technology" className="py-2">
      <SectionHeading title="Trending Now" subtitle="Most Read" />

      <ol className="divide-y divide-divider">
        {items.map((item) => (
          <li key={item.id} className="py-3.5 first:pt-1">
            <button
              type="button"
              onClick={() => onSelectStory(item.storyId)}
              className="group flex w-full items-start gap-3.5 text-left cursor-pointer"
            >
              <span className="font-serif text-xl font-bold tabular-nums text-ink-muted/70 group-hover:text-accent">
                {String(item.rank).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-serif text-base font-bold leading-snug text-ink group-hover:text-accent transition-colors">
                  {item.headline}
                </h3>
                <p className="mt-1 text-[11px] uppercase tracking-wider text-ink-muted">
                  {item.categoryLabel} · {item.readingTime}
                </p>
              </div>
              <ArrowUpRight
                className="mt-1 h-4 w-4 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}
