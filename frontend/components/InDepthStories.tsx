"use client";

import Image from "@/components/Poster";
import { Clock } from "lucide-react";
import { Story } from "@/lib/types";

interface InDepthStoriesProps {
  stories: Story[];
  onSelectStory: (story: Story, mode?: "quick" | "deep") => void;
}

export function InDepthStories({
  stories,
  onSelectStory,
}: InDepthStoriesProps) {
  const visible = stories.slice(0, 2);

  return (
    <section aria-label="In-Depth Stories" className="py-1">
      <div className="border-b border-ink pb-1.5">
        <h2 className="font-serif text-2xl font-bold italic text-ink">
          In-Depth
        </h2>
      </div>

      <div className="divide-y divide-divider">
        {visible.map((story) => (
          <article key={story.id} className="py-4 first:pt-3.5 last:pb-0">
            <div className="grid grid-cols-12 items-start gap-3">
              <div className="col-span-8">
                <button
                  type="button"
                  onClick={() => onSelectStory(story, "deep")}
                  className="text-left cursor-pointer"
                >
                  <h3 className="font-serif text-[17px] font-bold leading-snug text-ink transition-colors hover:text-accent">
                    {story.headline}
                  </h3>
                </button>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-3">
                  {story.summary}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {story.readingTime}
                  </span>
                  <span className="rounded-sm border border-divider bg-paper-secondary/60 px-2 py-0.5 font-medium text-ink">
                    {story.categoryLabel === "AI" ? "Analysis" : story.categoryLabel}
                  </span>
                </div>
              </div>

              <div className="col-span-4">
                <button
                  type="button"
                  onClick={() => onSelectStory(story, "deep")}
                  className="block w-full overflow-hidden rounded-sm border border-divider bg-[#10131a] cursor-pointer"
                >
                  <Image
                    src={story.posterImageUrl}
                    alt={story.headline}
                    width={240}
                    height={200}
                    loading="lazy"
                    className="aspect-[5/4] w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
