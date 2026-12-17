import Link from "next/link";
import { EditionRegion } from "@/lib/types";

interface MastheadProps {
  editionRegion: EditionRegion;
}

export function Masthead({ editionRegion }: MastheadProps) {
  return (
    <header className="border-b-2 border-ink bg-paper">
      <div className="mx-auto max-w-7xl px-4 pt-1 pb-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          {/* Left Laurel Crest Badge */}
          <div className="hidden md:col-span-3 md:flex md:items-center md:gap-2">
            <div className="inline-flex items-center gap-2 border border-divider/70 bg-paper-secondary/45 px-3 py-1.5">
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-5 shrink-0 text-ink-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                aria-hidden="true"
              >
                <path d="M16 4c-5 2-8 7-8 14m0 0c2-1 4-2 5-4m-5 4c-2-1-4-3-4-6m4 6c0-4 2-7 5-10" />
              </svg>
              <div className="text-center text-[10px] font-semibold leading-tight text-ink">
                <div>AI-Powered</div>
                <div>Personalized</div>
                <div>Tech Newspaper</div>
              </div>
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-5 shrink-0 text-ink-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                aria-hidden="true"
              >
                <path d="M8 4c5 2 8 7 8 14m0 0c-2-1-4-2-5-4m5 4c2-1 4-3 4-6m-4 6c0-4-2-7-5-10" />
              </svg>
            </div>
          </div>

          {/* Centered Classic Newspaper Masthead */}
          <div className="text-center md:col-span-6">
            <Link href="/" className="inline-block">
              <h1
                className="text-4xl tracking-tight text-ink sm:text-6xl"
                style={{ fontFamily: "var(--font-masthead)" }}
              >
                News of Tech
                <sup className="ml-0.5 text-xs font-sans font-normal align-super">
                  ®
                </sup>
              </h1>
            </Link>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-ink-muted sm:text-[11px]">
              The Global Technology Daily
            </p>
          </div>

          {/* Right Editorial Desk Links */}
          <div className="flex flex-col items-center gap-1 md:col-span-3 md:items-end">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
              {editionRegion}
            </span>
            <nav
              aria-label="Edition tools"
              className="flex items-center gap-4 text-[11px] font-semibold text-accent"
            >
              <Link className="hover:underline" href="/briefing">
                Daily Briefing
              </Link>
              <Link className="hover:underline" href="/compare">
                Compare AI
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
