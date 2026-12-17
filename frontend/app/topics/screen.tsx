"use client";
import Link from "next/link";
import Image from "@/components/Poster";
import { ArrowLeft } from "lucide-react";
import { useEdition } from "@/components/EditionProvider";

export default function TopicsIndexPage() {
  const { EXPLORE_TOPICS } = useEdition();
  return (
    <div className="min-h-screen bg-transparent text-ink">
      <header className="border-b border-divider bg-transparent">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Today&apos;s Edition</span>
          </Link>
          <Link
            href="/"
            className="text-2xl text-ink"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            News of Tech
          </Link>
          <Link
            href="/my-feed"
            className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline"
          >
            My Feed
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="border-b border-ink pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
            Editorial Directory
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink sm:text-4xl">
            Explore Topics
          </h1>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {!EXPLORE_TOPICS.length && <p>No topics available.</p>}
          {EXPLORE_TOPICS.map((topic) => (
            <Link
              key={topic.id}
              href={`/topics/${topic.slug}`}
              className="group flex flex-col border border-divider bg-paper transition-colors hover:border-ink"
            >
              <div className="overflow-hidden bg-ink">
                <Image
                  src={topic.imageUrl}
                  alt={topic.title}
                  width={400}
                  height={250}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4">
                <h2 className="font-serif text-lg font-bold text-ink group-hover:text-accent">
                  {topic.title}
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  {topic.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
