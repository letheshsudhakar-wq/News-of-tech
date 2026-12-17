"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import Image from "@/components/Poster";
import { X, BookOpen, Zap } from "lucide-react";
import { Story } from "@/lib/types";
import { SaveButton } from "./SaveButton";

interface ArticlePreviewModalProps {
  story: Story | null;
  initialMode?: "quick" | "deep";
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

export function ArticlePreviewModal({
  story,
  initialMode = "quick",
  isSaved,
  onToggleSave,
  onClose,
}: ArticlePreviewModalProps) {
  const [mode, setMode] = useState<"quick" | "deep">(initialMode);

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (story) dialog.current?.showModal();
  }, [story]);
  if (!story) return null;

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
      className="w-full max-w-none h-full max-h-none fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-ink bg-paper p-5 shadow-xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-divider pb-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">
            {story.categoryLabel} · {story.sourceName}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close article preview"
            className="rounded-sm p-1 text-ink-muted hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="article-modal-title"
          className="mt-4 font-serif text-2xl font-bold leading-tight text-ink sm:text-3xl"
        >
          {story.headline}
        </h2>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            By <strong className="text-ink">{story.author}</strong> ·{" "}
            {story.publishedAt} · {story.readingTime}
          </span>
          <SaveButton
            isSaved={isSaved}
            onToggle={() => onToggleSave(story.id)}
            label={story.headline}
          />
        </div>

        <div className="mt-4 overflow-hidden border border-divider bg-ink">
          <Image
            src={story.posterImageUrl}
            alt={story.headline}
            width={800}
            height={500}
            className="aspect-[16/9] w-full object-cover"
          />
        </div>

        <div className="mt-5 flex gap-2 border-b border-divider pb-3">
          <button
            type="button"
            onClick={() => setMode("quick")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "quick"
                ? "bg-ink text-paper"
                : "border border-divider text-ink-muted hover:text-ink"
            }`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quick Read</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("deep")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "deep"
                ? "bg-ink text-paper"
                : "border border-divider text-ink-muted hover:text-ink"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deep Read</span>
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-ink">
          {mode === "quick" ? (
            <p className="font-medium">{story.quickRead}</p>
          ) : (
            story.deepRead.map((para, i) => <p key={i}>{para}</p>)
          )}
        </div>
        <Link className="underline" href={"/article/" + story.slug}>
          Open full article
        </Link>
      </div>
    </dialog>
  );
}
