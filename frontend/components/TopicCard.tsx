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
    </Link>
  );
}
