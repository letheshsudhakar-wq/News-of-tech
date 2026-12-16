"use client";

import Image from "@/components/Poster";
import { Clock } from "lucide-react";
import { Story } from "@/lib/types";
import { SaveButton } from "./SaveButton";

interface EditorialHeroProps {
  featured: Story;
  supporting: Story[];
  editorsPicks: Story[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onSelectStory: (story: Story) => void;
}

export function EditorialHero({
  featured,
  supporting,
  editorsPicks,
  savedIds,
  onToggleSave,
  onSelectStory,
}: EditorialHeroProps) {
  return (
    <section aria-label="Lead stories" className="border-b border-divider py-7">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0">
        {/* Main Featured Story + Supporting Stories */}
        <div className="lg:col-span-8 lg:border-r lg:border-divider lg:pr-8">
          <article className="group">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
              <span>{featured.categoryLabel}</span>
              <span className="text-divider" aria-hidden="true">
                ·
              </span>
              <span className="text-ink-muted">Lead Dispatch</span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
              <div className="md:col-span-6">
                <button
                  type="button"
                  onClick={() => onSelectStory(featured)}
                  className="text-left cursor-pointer"
                >
                  <h2 className="font-serif text-3xl font-bold leading-[1.12] tracking-tight text-ink group-hover:text-accent transition-colors sm:text-4xl">
                    {featured.headline}
                  </h2>
                </button>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                  {featured.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-medium text-ink">
                      {featured.sourceName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {featured.readingTime}
                    </span>
                  </div>
                  <SaveButton
                    isSaved={savedIds.includes(featured.id)}
                    onToggle={() => onToggleSave(featured.id)}
                    label={featured.headline}
                  />
                </div>
              </div>

              <div className="md:col-span-6">
                <button
                  type="button"
                  onClick={() => onSelectStory(featured)}
                  className="block w-full overflow-hidden border border-divider bg-ink text-left cursor-pointer"
                >
                  <Image
                    src={featured.posterImageUrl}
                    alt={featured.mediaAlt ?? featured.headline}
                    width={800}
                    height={500}
                    priority
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </button>
                <p className="mt-1.5 text-[11px] text-ink-muted">
                  {featured.mediaAttribution} · {featured.publishedAt}
                </p>
              </div>
            </div>
          </article>

          {/* Supporting Stories Row */}
          {supporting.length > 0 && (
            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-divider pt-6 sm:grid-cols-2">
              {supporting.map((story) => (
                <article
                  key={story.id}
                  className="flex flex-col justify-between border-b border-divider pb-4 sm:border-b-0 sm:pb-0"
                >
                  <div>
                    <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <span className="text-accent">{story.categoryLabel}</span>
                      <span>·</span>
                      <span>{story.publishedAt}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="text-left cursor-pointer"
                    >
                      <h3 className="font-serif text-lg font-bold leading-snug text-ink hover:text-accent transition-colors">
                        {story.headline}
                      </h3>
                    </button>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                      {story.summary}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
                    <span>{story.readingTime}</span>
                    <SaveButton
                      isSaved={savedIds.includes(story.id)}
                      onToggle={() => onToggleSave(story.id)}
                      label={story.headline}
                      compact
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Editor's Picks Sidebar */}
        <aside className="lg:col-span-4 lg:pl-8" aria-label="Editor's Picks">
          <div className="border-b border-ink pb-2">
            <h3 className="font-serif text-xl font-bold italic text-ink">
              Editor&apos;s Picks
            </h3>
          </div>

          <div className="divide-y divide-divider">
            {editorsPicks.map((pick) => (
              <article key={pick.id} className="py-4 first:pt-4 last:pb-0">
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectStory(pick)}
                    className="shrink-0 overflow-hidden border border-divider bg-ink cursor-pointer"
                  >
                    <Image
                      src={pick.posterImageUrl}
                      alt={pick.mediaAlt ?? pick.headline}
                      width={96}
                      height={72}
                      className="h-16 w-20 object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {pick.categoryLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectStory(pick)}
                      className="mt-0.5 block text-left cursor-pointer"
                    >
                      <h4 className="font-serif text-sm font-bold leading-snug text-ink hover:text-accent transition-colors">
                        {pick.headline}
                      </h4>
                    </button>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
                      <span>{pick.readingTime}</span>
                      <SaveButton
                        isSaved={savedIds.includes(pick.id)}
                        onToggle={() => onToggleSave(pick.id)}
                        label={pick.headline}
                        compact
                      />
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
