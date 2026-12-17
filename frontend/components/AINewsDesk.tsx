"use client";

import { useState } from "react";
import { useRef, useEffect } from "react";
import type { Result } from "./DeskResult";
import dynamic from "next/dynamic";
const DeskResult = dynamic(
  () => import("./DeskResult").then((m) => m.DeskResult),
  { loading: () => <p role="status">Opening edition…</p> },
);
import { interpret, demo, message } from "@/lib/integration/api";
import { ArrowRight, Sparkles, Loader2, X, History } from "lucide-react";
import { PromptSuggestionItem, Story } from "@/lib/types";
import { PROMPT_HISTORY_KEY, useLocalHistory } from "@/lib/storage";

interface AINewsDeskProps {
  suggestions: PromptSuggestionItem[];
  stories: Story[];
  onSelectStory?: (story: Story) => void;
}

export function AINewsDesk({ suggestions, stories }: AINewsDeskProps) {
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [result, show] = useState<Result>();
  const [error, fail] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  function cancel() {
    current.current?.abort();
    current.current = null;
    setIsLoading(false);
  }
  const { history, addHistory, clearHistory } = useLocalHistory(
    PROMPT_HISTORY_KEY,
    4,
  );

  async function runPrompt(raw: string) {
    cancel();
    const q = raw.trim();
    fail("");
    show(undefined);
    setSubmittedPrompt(q);
    if (q.length < 2 || q.length > 500) {
      fail("Use 2 to 500 characters.");
      return;
    }
    addHistory(q);
    const c = new AbortController();
    current.current = c;
    setIsLoading(true);
    try {
      if (demo) {
        const [include, exclude = ""] = q
          .toLowerCase()
          .split(/without|exclude|\bno\s+/);
        const matches = stories.filter((s) => {
          const text = [s.headline, s.categoryLabel, s.summary, ...s.tags]
            .join(" ")
            .toLowerCase();
          if (
            exclude.trim() &&
            exclude
              .trim()
              .split(/\W+/)
              .some((w) => w.length > 2 && text.includes(w))
          )
            return false;
          return (
            /briefing|global tech/.test(include) ||
            include
              .split(/\W+/)
              .some(
                (w) =>
                  (w === "ai" || w.length >= 4) &&
                  text.includes(w.replace("indian", "india")),
              )
          );
        });
        show({
          items: matches,
          llm: false,
          received: new Date().toLocaleString(),
        });
      } else {
        const data = await interpret(q, c.signal);
        if (!c.signal.aborted)
          show({ ...data, received: new Date().toLocaleString() });
      }
    } catch (e) {
      if (!c.signal.aborted) fail(message(e));
    } finally {
      if (current.current === c) setIsLoading(false);
    }
  }
  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    runPrompt(prompt);
  };

  return (
    <section
      id="ai-news-desk"
      aria-label="AI News Desk"
      className="my-7 rounded-sm border border-divider bg-paper-secondary/30 p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="flex items-start gap-3.5 lg:col-span-4">
          <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center text-ink">
            <svg
              viewBox="0 0 36 36"
              className="h-10 w-10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              aria-hidden="true"
            >
              <ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(30 18 18)" />
              <ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(-30 18 18)" />
              <ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(90 18 18)" />
              <circle cx="18" cy="18" r="2.2" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-bold leading-tight text-ink">
              Your AI News Desk
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-[13px]">
              {demo
                ? "Sample mode active. Try a keyword filter to curate this demo edition."
                : "Describe what you want to follow, and we'll create a personalized tech newspaper for you."}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8">
          <form
            onSubmit={handleGenerate}
            className="flex items-center gap-2 rounded-full border border-divider bg-paper py-1.5 pl-4 pr-1.5 shadow-2xs focus-within:border-ink"
          >
            <Sparkles
              className="h-4 w-4 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="ai-desk-input" className="sr-only">
              Describe your personalized news feed
            </label>
            <input
              maxLength={500}
              id="ai-desk-input"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='e.g., "Latest AI breakthroughs, Indian startups and EV tech"'
              className="min-w-0 flex-1 bg-transparent py-1 text-sm italic text-ink placeholder:text-ink-muted/75 focus:outline-none"
            />
            {prompt && (
              <button
                type="button"
                onClick={() => setPrompt("")}
                aria-label="Clear prompt"
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              disabled={!prompt.trim() || isLoading}
              aria-label="Generate My Feed"
              className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition-colors hover:bg-accent disabled:opacity-45 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
                className="rounded-full border border-divider bg-paper px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-paper-secondary cursor-pointer"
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

      <div className="desk mt-3 flex flex-wrap gap-2">
        {isLoading ? (
          <>
            <p role="status">Requesting edition…</p>
            <button onClick={cancel}>Cancel</button>
          </>
        ) : (
          submittedPrompt && (
            <>
              <button onClick={() => runPrompt(submittedPrompt)}>
                {error ? "Retry" : "Regenerate"}
              </button>
              <button
                onClick={() => {
                  setPrompt(submittedPrompt);
                  document.getElementById("ai-desk-input")?.focus();
                }}
              >
                Refine prompt
              </button>
            </>
          )
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {result && (
        <DeskResult key={result.received + submittedPrompt} result={result} />
      )}
    </section>
  );
}
