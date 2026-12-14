"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Loader2, X, History } from "lucide-react";
import { PromptSuggestionItem, Story } from "@/lib/types";
import { PROMPT_HISTORY_KEY, useLocalHistory } from "@/lib/storage";

interface AINewsDeskProps {
  suggestions: PromptSuggestionItem[];
  stories: Story[];
  onSelectStory?: (story: Story) => void;
}

export function AINewsDesk({
  suggestions,
  stories,
  onSelectStory,
}: AINewsDeskProps) {
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [matchedStories, setMatchedStories] = useState<Story[]>([]);
  const { history, addHistory, clearHistory } = useLocalHistory(
    PROMPT_HISTORY_KEY,
    4
  );

  const runPrompt = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setSubmittedPrompt(trimmed);
    addHistory(trimmed);

    // Deterministic mock filtering for Phase 2 demonstration
    setTimeout(() => {
      const q = trimmed.toLowerCase();
      const filtered = stories.filter((s) => {
        if (
          (q.includes("without gadgets") || q.includes("exclude gadgets")) &&
          s.category === "gadgets"
        ) {
          return false;
        }
        return (
          s.headline.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.categoryLabel.toLowerCase().includes(q) ||
          s.tags.some((t) => q.includes(t.toLowerCase())) ||
          q.includes("briefing") ||
          q.includes("india") ||
          q.includes("ai") ||
          q.includes("cyber")
        );
      });

      setMatchedStories((filtered.length > 0 ? filtered : stories).slice(0, 3));
      setIsLoading(false);
    }, 380);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    runPrompt(prompt);
  };

  return (
    <section
      aria-label="AI News Desk"
      className="my-8 border border-divider bg-paper-secondary/50 p-5 sm:p-7"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-4">
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI News Desk · Demo</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl">
            Your News. Your Rules.
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            Describe what you want to follow, and we&apos;ll curate a
            personalized technology edition around your interests.
          </p>
        </div>

        <div className="lg:col-span-8">
          <form
            onSubmit={handleGenerate}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="ai-desk-input" className="sr-only">
              Describe your personalized news feed
            </label>
            <div className="relative flex flex-1 items-center">
              <input
                id="ai-desk-input"
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder='e.g., "Latest AI breakthroughs, Indian startups and EVs"'
                className="w-full border border-divider bg-paper px-4 py-2.5 pr-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
              />
              {prompt && (
                <button
                  type="button"
                  onClick={() => setPrompt("")}
                  aria-label="Clear prompt"
                  className="absolute right-2.5 text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!prompt.trim() || isLoading}
              className="inline-flex items-center justify-center gap-2 bg-ink px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-paper transition-colors hover:bg-accent disabled:opacity-45 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Curating...</span>
                </>
              ) : (
                <>
                  <span>Generate My Feed</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {/* Suggested Prompt Chips */}
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPrompt(item.prompt);
                  runPrompt(item.prompt);
                }}
                className="border border-divider bg-paper px-2.5 py-1 text-xs text-ink-muted transition-colors hover:border-ink hover:text-ink cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Recent Local Prompt History */}
          {history.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1 font-medium">
                <History className="h-3 w-3" aria-hidden="true" />
                Recent:
              </span>
              {history.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setPrompt(h);
                    runPrompt(h);
                  }}
                  className="underline decoration-divider hover:text-ink cursor-pointer"
                >
                  {h}
                </button>
              ))}
              <button
                type="button"
                onClick={clearHistory}
                className="ml-auto text-ink-muted hover:text-ink cursor-pointer"
              >
                Clear history
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mock Personalized Result Preview */}
      {submittedPrompt && !isLoading && (
        <div className="mt-6 border-t border-divider pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Demo Personalized Preview for:{" "}
              <span className="text-ink">&ldquo;{submittedPrompt}&rdquo;</span>
            </p>
            <div className="flex items-center gap-4">
              <Link
                href="/my-feed"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Open Full My Feed →
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedPrompt(null);
                  setMatchedStories([]);
                }}
                className="text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {matchedStories.map((story) => (
              <Link
                key={story.id}
                href={`/article/${story.slug}`}
                onClick={() => onSelectStory?.(story)}
                className="border border-divider bg-paper p-3.5 text-left transition-colors hover:border-ink"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                  {story.categoryLabel}
                </span>
                <h3 className="mt-1 font-serif text-base font-bold leading-snug text-ink">
                  {story.headline}
                </h3>
                <p className="mt-1.5 text-xs text-ink-muted">
                  {story.readingTime} · {story.sourceName}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
