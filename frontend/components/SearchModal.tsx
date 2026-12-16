"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import type { Story } from "@/lib/types";
import { demo, message, search } from "@/lib/integration/api";
import { useLocalHistory, SEARCH_HISTORY_KEY } from "@/lib/storage";
import { useEdition } from "./EditionProvider";
export function SearchModal({
  isOpen,
  stories,
  onClose,
}: {
  isOpen: boolean;
  stories: Story[];
  onClose: () => void;
  onSelectStory?: (s: Story) => void;
}) {
  const { EXPLORE_TOPICS } = useEdition();
  const modal = useRef<HTMLDialogElement>(null);
  const [query, set] = useState(""),
    [topic, filter] = useState(""),
    [offset, page] = useState(0),
    [retry, again] = useState(0);
  const { history, addHistory, clearHistory } =
    useLocalHistory(SEARCH_HISTORY_KEY);
  const [result, show] = useState<{
    key: string;
    items: Story[];
    total: number;
    error?: string;
  }>();
  const q = query.trim(),
    key = JSON.stringify([q, topic, offset, retry]);
  useEffect(() => {
    const el = modal.current;
    if (isOpen) el?.showModal();
    return () => el?.close();
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const c = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const local = stories.filter(
          (s) =>
            (!topic || s.category === topic) &&
            [s.headline, s.summary, s.sourceName, s.categoryLabel, ...s.tags]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
        );
        const data = demo
          ? { items: local.slice(offset, offset + 10), total: local.length }
          : await search(q, topic, offset, c.signal);
        if (!c.signal.aborted) show({ key, ...data });
      } catch (e) {
        if (!c.signal.aborted)
          show({ key, items: [], total: 0, error: message(e) });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [q, key, offset, topic, isOpen, stories]);
  if (!isOpen) return null;
  return (
    <dialog
      ref={modal}
      onCancel={onClose}
      aria-label="Search stories"
      className="desk bg-paper m-auto p-5 w-[94vw] max-w-xl max-h-[85dvh] overflow-auto backdrop:bg-ink/60"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          return;
        }
        if (
          !["ArrowDown", "ArrowUp"].includes(e.key) ||
          e.target instanceof HTMLSelectElement
        )
          return;
        const links = Array.from(e.currentTarget.querySelectorAll("a"));
        if (!links.length) return;
        e.preventDefault();
        const i = links.indexOf(document.activeElement as HTMLAnchorElement);
        links[
          (i < 0
            ? e.key === "ArrowDown"
              ? 0
              : links.length - 1
            : i + (e.key === "ArrowDown" ? 1 : -1) + links.length) %
            links.length
        ].focus();
      }}
    >
      <div className="flex gap-2">
        <input
          autoFocus
          type="search"
          aria-label="Search headlines, companies or topics"
          placeholder="Search headlines, companies or topics"
          className="min-w-0 flex-1"
          maxLength={200}
          value={query}
          onChange={(e) => {
            set(e.target.value);
            page(0);
          }}
        />
        <button onClick={onClose}>Close</button>
      </div>
      <select
        className="my-3"
        aria-label="Filter by topic"
        value={topic}
        onChange={(e) => {
          filter(e.target.value);
          page(0);
        }}
      >
        <option value="">All topics</option>
        {EXPLORE_TOPICS.map((t) => (
          <option key={t.slug} value={demo ? t.categoryId : t.title}>
            {t.title}
          </option>
        ))}
      </select>
      {!q && !!history.length && (
        <div>
          Recent searches{" "}
          {history.map((h) => (
            <button
              key={h}
              onClick={() => {
                set(h);
                page(0);
              }}
            >
              {h}
            </button>
          ))}
          <button onClick={clearHistory}>Clear</button>
        </div>
      )}
      {result?.key !== key ? (
        <p role="status">Searching…</p>
      ) : result.error ? (
        <p role="alert">
          {result.error} <button onClick={() => again(retry + 1)}>Retry</button>
        </p>
      ) : (
        <>
          <p role="status">
            {result.total ? result.total + " matches" : "No matching stories."}
          </p>
          {result.items.map((s) => (
            <Link
              href={"/article/" + s.slug}
              key={s.id}
              className="block py-3 border-t border-divider"
              onClick={() => {
                if (q) addHistory(q);
                onClose();
              }}
            >
              <strong className="font-serif">{s.headline}</strong>
              <p className="text-xs text-ink">
                {s.summary} · {s.sourceName} · {s.publishedAt}
              </p>
            </Link>
          ))}
          {offset > 0 && (
            <button onClick={() => page(offset - 10)}>Previous</button>
          )}
          {offset + 10 < result.total && (
            <button onClick={() => page(offset + 10)}>Next</button>
          )}
        </>
      )}
    </dialog>
  );
}
