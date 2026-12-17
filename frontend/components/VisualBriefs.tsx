"use client";

import Image from "@/components/Poster";
import { Play } from "lucide-react";
import { Story } from "@/lib/types";
import { SaveButton } from "./SaveButton";

interface VisualBriefsProps {
  stories: Story[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onSelectStory: (story: Story) => void;
}

export function VisualBriefs({
  stories,
  savedIds,
  onToggleSave,
  onSelectStory,
}: VisualBriefsProps) {
  const leadVisual = stories[0];
  const secondaryVisuals = stories.slice(1, 3);

  return (
    <section id="visual-briefs" aria-label="Visual Briefs" className="py-1">
      {!leadVisual ? (
        <div className="flex aspect-[4/4.2] items-center justify-center rounded-md border border-divider bg-paper-secondary/40 p-6 text-center text-xs text-ink-muted">
          No visual briefs in this edition.
        </div>
      ) : (
        <div className="space-y-3">
          {/* Featured Figure 1 Dark Visual Brief Card */}
          <article className="group relative overflow-hidden rounded-md border border-ink bg-[#10131a] text-white">
            <button
              type="button"
              onClick={() => onSelectStory(leadVisual)}
              className="relative block w-full text-left cursor-pointer"
            >
              <Image
                src={leadVisual.posterImageUrl}
                alt={leadVisual.mediaAlt ?? leadVisual.headline}
                width={640}
                height={680}
                className="aspect-[4/4.2] w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/60"
              />

              <div className="absolute top-4 left-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/95">
                  VISUAL BRIEF
                </p>
                <p className="text-[11px] text-white/75">
                  {leadVisual.visualDuration || "60-Second Story"}
                </p>
              </div>

              <span
                aria-hidden="true"
                className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/70 bg-black/50 text-white backdrop-blur-xs transition-transform group-hover:scale-110"
              >
                <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
              </span>

              <div className="absolute right-4 bottom-4 left-4">
                <h3 className="font-serif text-2xl font-bold leading-tight text-white">
                  {leadVisual.headline}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/80 line-clamp-2">
                  {leadVisual.summary}
                </p>
              </div>
            </button>
          </article>

          {/* Compact Secondary Visual Brief Strip */}
          {secondaryVisuals.length > 0 && (
            <div className="flex items-center justify-between gap-3 border-t border-divider pt-2.5 text-xs">
              <button
                type="button"
                onClick={() => onSelectStory(secondaryVisuals[0])}
                className="truncate text-left font-serif font-semibold text-ink hover:text-accent cursor-pointer"
              >
                Next Visual: {secondaryVisuals[0].headline}
              </button>
              <SaveButton
                isSaved={savedIds.includes(leadVisual.id)}
                onToggle={() => onToggleSave(leadVisual.id)}
                label={leadVisual.headline}
                compact
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
