"use client";

import { Story } from "@/lib/types";
import { LivingVisualCard } from "./LivingVisualCard";
import { SectionHeading } from "./SectionHeading";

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
  return (
    <section
      aria-label="Living Visuals"
      className="border-b border-divider py-8"
    >
      <SectionHeading
        title="Living Visuals"
        subtitle={
          stories.length
            ? "Hover or tap play on motion stories"
            : "No visual stories in this edition"
        }
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {stories.map((story) => (
          <LivingVisualCard
            key={story.id}
            story={story}
            isSaved={savedIds.includes(story.id)}
            onToggleSave={onToggleSave}
            onSelectStory={onSelectStory}
          />
        ))}
      </div>
    </section>
  );
}
