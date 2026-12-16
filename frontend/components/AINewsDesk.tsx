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
      aria-label="AI News Desk"
      className="my-8 border border-divider bg-paper-secondary/50 p-5 sm:p-7"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-4">
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI News Desk {demo && "· Sample filter"}</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl">
            Your News. Your Rules.
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {demo
              ? "Live generation is unavailable in demo mode. Try a keyword filter on sample stories."
              : "Describe the coverage you want. Your prompt is sent for topic selection and kept in recent prompts on this device."}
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
                maxLength={500}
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
