"use client";

import Link from "next/link";
import Image from "@/components/Poster";
import { TopicTile } from "@/lib/types";

interface TopicCardProps {
  topic: TopicTile;
}

export function TopicCard({ topic }: TopicCardProps) {
  return (
    <Link
      href={"/topics/" + topic.slug}
      className="group flex flex-col overflow-hidden rounded-sm border border-divider bg-paper-secondary/35 text-left transition-colors hover:border-ink cursor-pointer"
    >
      <div className="overflow-hidden border-b border-divider/60 bg-paper-secondary">
        <Image
          src={topic.imageUrl}
          alt={topic.title}
          width={320}
          height={200}
          loading="lazy"
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="p-2.5">
        <h3 className="font-serif text-base font-bold leading-tight text-ink transition-colors group-hover:text-accent">
          {topic.title}
        </h3>
        <p className="mt-0.5 truncate text-[10px] text-ink-muted">
          {topic.subtitle}
        </p>
      </div>
    </Link>
  );
}
