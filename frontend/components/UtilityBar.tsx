"use client";

import Link from "next/link";
import { demo } from "@/lib/integration/api";
import { Bookmark, Globe, Search, User } from "lucide-react";
import { EditionRegion } from "@/lib/types";

interface UtilityBarProps {
  editionDate: string;
  editionRegion: EditionRegion;
  onEditionChange: (region: EditionRegion) => void;
  savedCount: number;
  onOpenSearch: () => void;
  onOpenSaved: () => void;
}

const EDITIONS: EditionRegion[] = [
  "Global Edition",
  "India Edition",
  "US Edition",
  "Europe Edition",
];

export function UtilityBar({
  editionDate,
  editionRegion,
  onEditionChange,
  savedCount,
  onOpenSearch,
  onOpenSaved,
}: UtilityBarProps) {
  return (
    <div className="border-b border-divider bg-paper/95 text-xs text-ink-muted">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-3 overflow-hidden">
          <time className="whitespace-nowrap font-medium text-ink">
            {editionDate}
          </time>
          <span className="hidden text-divider sm:inline" aria-hidden="true">
            |
          </span>
          {demo && (
            <label className="flex items-center gap-1.5">
              <Globe
                className="h-3.5 w-3.5 text-ink-muted"
                aria-hidden="true"
              />
              <span className="sr-only">Select edition</span>
              <select
                value={editionRegion}
                onChange={(e) =>
                  onEditionChange(e.target.value as EditionRegion)
                }
                className="bg-transparent font-medium text-ink-muted hover:text-ink focus:outline-none cursor-pointer"
              >
                {EDITIONS.map((ed) => (
                  <option key={ed} value={ed} className="bg-paper text-ink">
                    {ed}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search stories"
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaved}
            aria-label={`Saved ${savedCount} articles`}
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Saved</span>
            <span className="rounded-sm bg-paper-secondary px-1.5 py-0.5 text-[10px] font-semibold text-ink">
              {savedCount}
            </span>
          </button>

          <Link
            href="/account"
            aria-label="Reader account"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-divider bg-paper-secondary/60 text-ink-muted transition-colors hover:border-ink hover:text-ink cursor-pointer"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
