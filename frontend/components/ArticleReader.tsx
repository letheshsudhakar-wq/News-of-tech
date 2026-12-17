"use client";

import { useEffect, useState } from "react";
import Image from "@/components/Poster";
import Link from "next/link";
import { ArrowLeft, BookOpen, Clock, Zap, ExternalLink } from "lucide-react";
import { Story } from "@/lib/types";
import { trackInteraction, useSavedStories } from "@/lib/storage";
import { SaveButton } from "./SaveButton";
import { ShareButton } from "./ShareButton";
import { ReadingProgress } from "./ReadingProgress";

import { demo } from "@/lib/integration/api";
import { LivingVisualCard } from "./LivingVisualCard";
import { StoryTimeline, StoryContext } from "./StoryContext";
import { ArticleAudioPlayer } from "./Audio";
import { contextFor, rank } from "@/lib/editorial";
import { rememberStory, useUserPreferences } from "@/lib/storage";
interface ArticleReaderProps {
  context: ReturnType<typeof contextFor>;
  story: Story;
  relatedStories: Story[];
}

export function ArticleReader({
  story,
  relatedStories: pool,
  context,
}: ArticleReaderProps) {
  const [mode, setMode] = useState<"quick" | "deep">("deep");
  useEffect(() => {
    const timer = setTimeout(() => {
      if (location.hash === "#quick") setMode("quick");
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  const { savedIds, toggleSave } = useSavedStories();
  const { preferences } = useUserPreferences();
  const recommendations = rank(pool, preferences, savedIds, story).slice(0, 3);
  const relatedStories = recommendations.map((r) =>
    pool.find((s) => s.id === r.id)!,
  );
  const isSaved = savedIds.includes(story.id);

  useEffect(() => {
    trackInteraction("article_opened", story.id);
    return rememberStory(story.id);
  }, [story.id]);

  useEffect(() => {
    if (
      !demo &&
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.ready
        .then((reg) =>
          reg.active?.postMessage({
            type: "published",
            path: "/article/" + story.slug,
            story: {
              id: story.id,
              headline: story.headline,
              publisher: story.sourceName,
              published: story.publishedAt,
              paragraphs: [
                story.summary,
                ...story.deepRead,
                ...(story.corrections ?? []).map(
                  (c) => c.correction_type + " · " + c.summary,
                ),
              ],
            },
          }),
        )
        .catch(() => {});
    }
  }, [story]);
  return (
    <div className="min-h-screen bg-paper text-ink">
      <ReadingProgress />

      {/* Top Editorial Bar */}
      <div className="border-b border-divider bg-paper/95">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Edition</span>
          </Link>

          <Link
            href="/"
            className="text-xl text-ink"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            News of Tech
          </Link>

          <div className="flex items-center gap-2">
            <SaveButton
              isSaved={isSaved}
              onToggle={() => toggleSave(story.id)}
              label={story.headline}
            />
            <ShareButton title={story.headline} />
          </div>
        </div>
      </div>

      <main>
        <article className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-2 text-xs text-ink-muted"
          >
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/topics/${story.category}`}
              className="text-accent hover:underline"
            >
              {story.categoryLabel}
            </Link>
          </nav>

          {/* Header */}
          <header className="border-b border-divider pb-6">
            <p className="text-accent text-xs mb-3">
              {demo
                ? "Sample edition · Demo reporting"
                : story.aiGenerated
                  ? "AI-generated article"
                  : "News of Tech"}
            </p>
            <h1 className="font-serif text-3xl font-bold leading-[1.12] tracking-tight text-ink sm:text-5xl">
              {story.headline}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-muted sm:text-lg">
              {story.summary}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
              {story.author && (
                <span>
                  By <strong className="text-ink">{story.author}</strong> ·{" "}
                </span>
              )}
              <span>{story.sourceName}</span>
              <span aria-hidden="true">·</span>
              <time>{story.publishedAt}</time>
              {story.updatedAt && <span>Updated {story.updatedAt}</span>}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {story.readingTime}
              </span>
            </div>
          </header>

          {/* Hero Visual */}
          {story.motionVideoUrl ? (
            <LivingVisualCard
              embedded
              story={story}
              isSaved={isSaved}
              onToggleSave={toggleSave}
            />
          ) : (
            <figure className="my-7">
              <div className="overflow-hidden border border-divider bg-ink">
                <Image
                  src={story.posterImageUrl}
                  alt={story.mediaAlt ?? story.headline}
                  width={1000}
                  height={580}
                  priority
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
              <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                <span>{story.mediaAttribution}</span>
                {story.mediaProvenance && <span>{story.mediaProvenance}</span>}
              </figcaption>
            </figure>
          )}

          {/* Reading Mode Switcher */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-divider py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={mode === "quick"}
                onClick={() => setMode("quick")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                  mode === "quick"
                    ? "bg-ink text-paper"
                    : "border border-divider bg-paper text-ink-muted hover:text-ink"
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Quick Read</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "deep"}
                onClick={() => setMode("deep")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                  mode === "deep"
                    ? "bg-ink text-paper"
                    : "border border-divider bg-paper text-ink-muted hover:text-ink"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Deep Read ({story.readingTime})</span>
              </button>
            </div>
          </div>

          <ArticleAudioPlayer
            track={{
              title: story.headline,
              text:
                story.headline +
                ". " +
                (mode === "quick"
                  ? story.quickRead
                  : story.deepRead.join(" ") || story.summary),
              url: mode === "deep" ? story.audioUrl : undefined,
            }}
          />
          <div className="mb-5" />
          {/* Reading Body */}
          {mode === "quick" ? (
            <section aria-label="Quick Read" className="space-y-6">
              <div className="border-l-2 border-accent bg-paper-secondary/50 p-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Executive Summary
                </h2>
                <p className="mt-2 text-base font-medium leading-relaxed text-ink">
                  {story.quickRead}
                </p>
              </div>

              {story.quickReadFacts && story.quickReadFacts.length > 0 && (
                <div>
                  <h3 className="font-serif text-xl font-bold text-ink">
                    Key points
                  </h3>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
                    {story.quickReadFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}

              {story.whyItMatters && (
                <div className="border-t border-divider pt-5">
                  <h3 className="font-serif text-xl font-bold text-ink">
                    Why It Matters
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {story.whyItMatters}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMode("deep")}
                className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
              >
                Switch to Deep Read →
              </button>
            </section>
          ) : (
            <section
              aria-label="Deep Read"
              className="mx-auto max-w-2xl space-y-5 text-base leading-[1.78] text-ink"
            >
              {!story.deepRead.length && (
                <p>Full text unavailable. See original sources below.</p>
              )}
              {story.deepRead.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}

              {story.whyItMatters && (
                <div className="my-6 border-l-2 border-ink bg-paper-secondary/50 p-5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
                    Why It Matters
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {story.whyItMatters}
                  </p>
                </div>
              )}
            </section>
          )}

          {story.timeline?.length ? (
            <aside className="desk">
              <StoryTimeline events={story.timeline} />
            </aside>
          ) : null}
          {story.claims?.length ? (
            <aside className="desk">
              <section>
                <h2>Story intelligence</h2>
                {story.claims.map((c) => (
                  <details key={c.id}>
                    <summary>
                      {c.is_analysis
                        ? "Analysis"
                        : c.verification_status.replaceAll("_", " ")}{" "}
                      · {c.statement}
                    </summary>
                    {story.sources
                      ?.filter(
                        (r) => r.id && c.citation_ids.includes(r.id) && r.url,
                      )
                      .map((r) => (
                        <a
                          className="block"
                          key={r.id}
                          rel="noreferrer"
                          target="_blank"
                          href={r.url}
                        >
                          {r.title} · {r.publisher}
                        </a>
                      ))}
                    <a href="#sources">Review sources</a>
                  </details>
                ))}
              </section>
            </aside>
          ) : null}
          {story.corrections?.map((c) => (
            <p key={c.id} className="my-5 border-l-2 border-accent pl-4">
              <b>
                {c.correction_type} · {c.corrected_at}
              </b>{" "}
              {c.summary}
            </p>
          ))}
          {context && <StoryContext data={context} />}
          {/* Tags & Sources */}
          <footer id="sources" className="mt-10 border-t border-divider pt-6">
            <div className="flex flex-wrap gap-2">
              {story.tags.map((tag) => (
                <span
                  key={tag}
                  className="border border-divider bg-paper-secondary/50 px-2.5 py-1 text-xs text-ink-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <div className="mt-6 border border-divider bg-paper-secondary/30 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Source Attribution
              </h2>
              <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
                {(
                  story.sources ?? [
                    {
                      title: story.sourceName,
                      publisher: story.sourceName,
                      url: story.sourceUrl,
                    },
                  ]
                ).map((src, i) => (
                  <li key={i} className="flex items-center gap-1.5">
                    <ExternalLink
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {src.url.startsWith("http") ? (
                        <a
                          href={src.url}
                          className="underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {src.title} ↗
                        </a>
                      ) : (
                        src.title
                      )}{" "}
                      — <strong className="text-ink">{src.publisher}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </footer>

          {/* Related Stories */}
          {relatedStories.length > 0 && (
            <section
              aria-label="Related Stories"
              className="mt-12 border-t border-ink pt-6"
            >
              <h2 className="font-serif text-2xl font-bold text-ink">
                Related Stories
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
                {relatedStories.map((rel, i) => (
                  <Link
                    key={rel.id}
                    href={`/article/${rel.slug}`}
                    className="group border border-divider bg-paper p-4 transition-colors hover:border-ink"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                      {recommendations[i].reason} · {rel.categoryLabel}
                    </span>
                    <h3 className="mt-1 font-serif text-base font-bold leading-snug text-ink group-hover:text-accent">
                      {rel.headline}
                    </h3>
                    <p className="mt-2 text-xs text-ink-muted">
                      {rel.readingTime}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>
    </div>
  );
}
