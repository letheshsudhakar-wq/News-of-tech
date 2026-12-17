"use client";

import Image from "@/components/Poster";
import { BookOpen, Zap } from "lucide-react";
import { Story } from "@/lib/types";
import { SectionHeading } from "./SectionHeading";

interface InDepthStoriesProps {
  stories: Story[];
  onSelectStory: (story: Story, mode?: "quick" | "deep") => void;
}

export function InDepthStories({
  stories,
  onSelectStory,
}: InDepthStoriesProps) {
  return (
    <section aria-label="In-Depth Stories" className="py-2">
      <SectionHeading
        title="In-Depth"
        subtitle="Long-Form Analysis & Reporting"
      />

      <div className="divide-y divide-divider">
        {stories.map((story, idx) => (
          <article
            key={story.id}
            className="grid grid-cols-1 gap-5 py-6 first:pt-2 last:pb-0 sm:grid-cols-12 sm:items-center"
          >
            <div className={idx === 0 ? "sm:col-span-7" : "sm:col-span-8"}>
              <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
                <span>{story.categoryLabel}</span>
                <span className="text-divider" aria-hidden="true">
                  ·
                </span>
                <span className="text-ink-muted">{story.sourceName}</span>
              </div>

              <button
                type="button"
                onClick={() => onSelectStory(story, "deep")}
                className="text-left cursor-pointer"
              >
                <h3 className="font-serif text-xl font-bold leading-snug text-ink hover:text-accent transition-colors sm:text-2xl">
                  {story.headline}
                </h3>
              </button>

              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {story.summary}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectStory(story, "quick")}
                  className="inline-flex items-center gap-1.5 border border-divider bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Quick Read</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStory(story, "deep")}
                  className="inline-flex items-center gap-1.5 bg-ink px-3 py-1.5 text-xs font-medium text-paper transition-colors hover:bg-accent cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deep Read · {story.readingTime}</span>
                </button>
              </div>
            </div>

            <div className={idx === 0 ? "sm:col-span-5" : "sm:col-span-4"}>
              <button
                type="button"
                onClick={() => onSelectStory(story, "deep")}
                className="block w-full overflow-hidden border border-divider bg-ink cursor-pointer"
              >
                <Image
                  src={story.posterImageUrl}
                  alt={story.headline}
                  width={600}
                  height={380}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
