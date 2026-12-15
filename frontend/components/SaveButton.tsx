"use client";

import { Bookmark } from "lucide-react";

interface SaveButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  label?: string;
  compact?: boolean;
}

export function SaveButton({
  isSaved,
  onToggle,
  label = "Save article",
  compact = false,
}: SaveButtonProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={isSaved ? `Remove ${label} from saved` : "Save " + label}
      aria-pressed={isSaved}
      className={`inline-flex items-center gap-1.5 rounded-sm border transition-colors cursor-pointer ${
        compact ? "px-2 py-1 text-xs" : "px-2.5 py-1.5 text-xs font-medium"
      } ${
        isSaved
          ? "border-accent bg-accent/10 text-accent"
          : "border-divider bg-transparent text-ink-muted hover:border-ink hover:text-ink"
      }`}
    >
      <span className="sr-only" role="status">
        {isSaved ? "Saved" : ""}
      </span>
      <Bookmark
        className={`h-3.5 w-3.5 ${isSaved ? "fill-accent text-accent" : ""}`}
        aria-hidden="true"
      />
      {!compact && <span>{isSaved ? "Saved" : "Save"}</span>}
    </button>
  );
}
