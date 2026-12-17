import Link from "next/link";
import { EditionRegion } from "@/lib/types";

interface MastheadProps {
  editionRegion: EditionRegion;
}

export function Masthead({ editionRegion }: MastheadProps) {
  return (
    <header className="border-b-2 border-ink bg-transparent">
      <div className="mx-auto max-w-7xl px-4 pt-1 pb-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          {/* Left Laurel Crest Badge */}
          <div className="hidden md:col-span-3 md:flex md:items-center">
            <div className="inline-flex items-center gap-1.5 px-1 py-1">
              <svg
                viewBox="0 0 28 42"
                className="h-10 w-6 shrink-0 text-ink/75"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M18 39c-6-4-11-11-12-20C5 11 9 5 14 2c-2 5-3 10-2 16 1 8 4 14 9 19l-3 2z" opacity="0.7" />
                <ellipse cx="10" cy="10" rx="3.2" ry="1.8" transform="rotate(-30 10 10)" />
                <ellipse cx="8" cy="17" rx="3.4" ry="1.8" transform="rotate(-15 8 17)" />
                <ellipse cx="8" cy="24" rx="3.4" ry="1.8" transform="rotate(5 8 24)" />
                <ellipse cx="11" cy="31" rx="3.2" ry="1.8" transform="rotate(25 11 31)" />
              </svg>
              <div className="text-center font-serif text-[11px] font-semibold leading-tight text-ink">
                <div>AI-Powered</div>
                <div>Personalized</div>
                <div>Tech Newspaper</div>
              </div>
              <svg
                viewBox="0 0 28 42"
                className="h-10 w-6 shrink-0 text-ink/75"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M10 39c6-4 11-11 12-20 1-8-3-14-8-17 2 5 3 10 2 16-1 8-4 14-9 19l3 2z" opacity="0.7" />
                <ellipse cx="18" cy="10" rx="3.2" ry="1.8" transform="rotate(30 18 10)" />
                <ellipse cx="20" cy="17" rx="3.4" ry="1.8" transform="rotate(15 20 17)" />
                <ellipse cx="20" cy="24" rx="3.4" ry="1.8" transform="rotate(-5 20 24)" />
                <ellipse cx="17" cy="31" rx="3.2" ry="1.8" transform="rotate(-25 17 31)" />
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
