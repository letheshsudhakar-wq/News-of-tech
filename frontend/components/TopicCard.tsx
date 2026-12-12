"use client";

import Image from "next/image";
import { CategoryId, TopicTile } from "@/lib/types";

interface TopicCardProps {
  topic: TopicTile;
  onSelectTopic: (categoryId: CategoryId) => void;
}

export function TopicCard({ topic, onSelectTopic }: TopicCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelectTopic(topic.categoryId)}
      className="group flex flex-col overflow-hidden border border-divider bg-paper text-left transition-colors hover:border-ink cursor-pointer"
    >
      <div className="overflow-hidden bg-ink">
        <Image
          src={topic.imageUrl}
          alt={topic.title}
          width={400}
          height={250}
          loading="lazy"
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="p-3.5">
        <h3 className="font-serif text-base font-bold text-ink group-hover:text-accent transition-colors">
          {topic.title}
        </h3>
        <p className="mt-1 text-[11px] text-ink-muted">{topic.subtitle}</p>
      </div>
    </button>
  );
}
