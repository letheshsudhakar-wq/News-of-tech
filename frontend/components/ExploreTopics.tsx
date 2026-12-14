"use client";

import { CategoryId, TopicTile } from "@/lib/types";
import { SectionHeading } from "./SectionHeading";
import { TopicCard } from "./TopicCard";

interface ExploreTopicsProps {
  topics: TopicTile[];
  onSelectTopic: (categoryId: CategoryId) => void;
}

export function ExploreTopics({ topics, onSelectTopic }: ExploreTopicsProps) {
  return (
    <section aria-label="Explore Topics" className="border-b border-divider py-8">
      <SectionHeading
        title="Explore by Topic"
        subtitle="Dive into the tech worlds that matter to you"
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {topics.map((topic) => (
          <TopicCard
            key={topic.id}
            topic={topic}
            onSelectTopic={onSelectTopic}
          />
        ))}
      </div>
    </section>
  );
}
