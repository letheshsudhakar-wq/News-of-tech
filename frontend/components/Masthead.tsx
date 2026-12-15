import Link from "next/link";
import { EditionRegion } from "@/lib/types";

interface MastheadProps {
  editionRegion: EditionRegion;
}

export function Masthead({ editionRegion }: MastheadProps) {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">
        <div className="flex flex-col items-center text-center">
          <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-muted">
            <span>Vol. I · No. 12</span>
            <span aria-hidden="true">·</span>
            <span>{editionRegion}</span>
          </div>

          <h1
            className="text-4xl tracking-tight text-ink sm:text-6xl md:text-7xl"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            News of Tech
          </h1>

          <div className="mt-2.5 flex w-full max-w-xl items-center gap-3">
            <span className="h-px flex-1 bg-divider" aria-hidden="true" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-ink-muted">
              The Living Newspaper
            </p>
            <span className="h-px flex-1 bg-divider" aria-hidden="true" />
          </div>
          <nav
            aria-label="Edition tools"
            className="mt-2 flex items-center gap-5 text-xs font-semibold text-accent"
          >
            <Link className="py-2" href="/briefing">
              Daily briefing
            </Link>
            <Link className="py-2" href="/compare">
              Compare AI coverage
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
