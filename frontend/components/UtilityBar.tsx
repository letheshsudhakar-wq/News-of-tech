"use client";

import Link from "next/link";
import { Bell, Bookmark, Globe, MapPin, Search, User } from "lucide-react";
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

function formatTopDate(raw: string): string {
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return raw;
  return new Date(parsed).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function UtilityBar({
  editionDate,
  editionRegion,
  onEditionChange,
  savedCount,
  onOpenSearch,
  onOpenSaved,
}: UtilityBarProps) {
  return (
    <div className="bg-transparent text-xs text-ink-muted">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-3 pb-1 sm:px-6">
        <div className="flex flex-wrap items-center gap-3 overflow-hidden">
          <time className="whitespace-nowrap font-medium text-ink">
            {formatTopDate(editionDate)}
          </time>
          <span className="hidden text-divider sm:inline" aria-hidden="true">
            ·
          </span>
          <label className="flex items-center gap-1">
            {editionRegion === "India Edition" ? (
              <MapPin className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            ) : (
              <Globe className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            )}
            <span className="sr-only">Select edition</span>
            <select
              value={editionRegion}
              onChange={(e) => onEditionChange(e.target.value as EditionRegion)}
              className="bg-transparent font-medium text-ink-muted hover:text-ink focus:outline-none cursor-pointer"
            >
              {EDITIONS.map((ed) => (
                <option key={ed} value={ed} className="bg-paper text-ink">
                  {ed}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search stories"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <Link
            href="/briefing"
            aria-label="Daily Briefing"
            title="Daily Briefing"
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
          </Link>

          <button
            type="button"
            onClick={onOpenSaved}
            aria-label={`Saved ${savedCount} articles`}
            title={`Saved (${savedCount})`}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-ink-muted transition-colors hover:bg-paper-secondary hover:text-ink cursor-pointer"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-ink">{savedCount}</span>
          </button>

          <Link
            href="/account"
            aria-label="Reader account"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-divider bg-paper-secondary text-ink transition-colors hover:border-ink cursor-pointer"
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
