"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TopicTile } from "@/lib/types";
import { TopicCard } from "./TopicCard";

interface ExploreTopicsProps {
  topics: TopicTile[];
}

export function ExploreTopics({ topics }: ExploreTopicsProps) {
  return (
    <section aria-label="Explore Topics" className="border-b border-divider py-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3 border-b border-divider pb-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="font-serif text-2xl font-bold italic text-ink">
            Explore by Topic
          </h2>
          <p className="text-xs italic text-ink-muted">
            Dive into the tech worlds that matter to you
          </p>
        </div>
        <Link
          href="/topics"
          className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-accent"
        >
          <span>View All Topics</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {topics.slice(0, 6).map((topic) => (
          <TopicCard key={topic.id} topic={topic} />
        ))}
      </div>
    </section>
  );
}
