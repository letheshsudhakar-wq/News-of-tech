"use client";

import Image from "@/components/Poster";
import { Clock, Globe, Play } from "lucide-react";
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

function formatEditorialDate(raw: string): string {
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return raw;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function EditorialHero({
  featured,
  supporting,
  editorsPicks,
  savedIds,
  onToggleSave,
  onSelectStory,
}: EditorialHeroProps) {
  const primaryChip = featured.tags[0] || featured.sourceName;

  return (
    <section aria-label="Lead stories" className="border-b border-divider py-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0">
        {/* Main Featured Story + Supporting Stories */}
        <div className="lg:col-span-8 lg:border-r lg:border-divider lg:pr-8">
          <article className="group">
            <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
              <span className="text-accent">{featured.categoryLabel}</span>
              <span className="text-divider" aria-hidden="true">
                ·
              </span>
              <span className="text-ink">
                {featured.isFeatured ? "BREAKING" : "LEAD DISPATCH"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-stretch">
              <div className="flex flex-col justify-between md:col-span-6">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectStory(featured)}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="font-serif text-3xl font-bold leading-[1.08] tracking-tight text-ink transition-colors group-hover:text-accent sm:text-[38px]">
                      {featured.headline}
                    </h2>
                  </button>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
                    {featured.summary}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {featured.readingTime}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {featured.sourceName}
                    </span>
                    {primaryChip && (
                      <span className="rounded-sm border border-divider bg-paper-secondary/60 px-2 py-0.5 text-[11px] font-medium text-ink">
                        {primaryChip}
                      </span>
                    )}
                  </div>
                  <SaveButton
                    isSaved={savedIds.includes(featured.id)}
                    onToggle={() => onToggleSave(featured.id)}
                    label={featured.headline}
                    compact
                  />
                </div>
              </div>

              {/* Dark Cinema Frame with Viewfinder Corner Brackets & Play Cue */}
              <div className="md:col-span-6">
                <button
                  type="button"
                  onClick={() => onSelectStory(featured)}
                  aria-label={`Read ${featured.headline}`}
                  className="relative block w-full overflow-hidden rounded-md border border-ink/80 bg-[#10131a] text-left cursor-pointer"
                >
                  <Image
                    src={featured.posterImageUrl}
                    alt={featured.mediaAlt ?? featured.headline}
                    width={800}
                    height={500}
                    priority
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />

                  {/* Subtle viewfinder corner brackets matching Figure 1 */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3 left-3 h-4 w-4 border-t border-l border-white/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3 right-3 h-4 w-4 border-t border-r border-white/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-white/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-white/55"
                  />

                  <span
                    aria-hidden="true"
                    className="absolute right-3.5 bottom-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/70 bg-black/55 text-white backdrop-blur-xs transition-transform group-hover:scale-110"
                  >
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                  </span>
                </button>
              </div>
            </div>
          </article>

          {/* Supporting Stories Row */}
          {supporting.length > 0 && (
            <div className="mt-7 grid grid-cols-1 gap-6 border-t border-divider pt-5 sm:grid-cols-2">
              {supporting.map((story) => (
                <article
                  key={story.id}
                  className="flex flex-col justify-between border-b border-divider pb-4 sm:border-b-0 sm:pb-0"
                >
                  <div>
                    <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <span className="text-accent">{story.categoryLabel}</span>
                      <span>·</span>
                      <span>{formatEditorialDate(story.publishedAt)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="text-left cursor-pointer"
                    >
                      <h3 className="font-serif text-lg font-bold leading-snug text-ink transition-colors hover:text-accent">
                        {story.headline}
                      </h3>
                    </button>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                      {story.summary}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {story.readingTime}
                    </span>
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
        <aside className="lg:col-span-4 lg:pl-7" aria-label="Editor's Picks">
          <div className="border-b border-ink pb-1.5">
            <h3 className="font-serif text-2xl font-bold italic text-ink">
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
                    className="shrink-0 overflow-hidden rounded-sm border border-divider bg-[#10131a] cursor-pointer"
                  >
                    <Image
                      src={pick.posterImageUrl}
                      alt={pick.mediaAlt ?? pick.headline}
                      width={80}
                      height={80}
                      className="h-16 w-16 object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectStory(pick)}
                      className="block text-left cursor-pointer"
                    >
                      <h4 className="font-serif text-[15px] font-bold leading-snug text-ink transition-colors hover:text-accent">
                        {pick.headline}
                      </h4>
                    </button>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {pick.readingTime}
                      </span>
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
