"use client";

import { useState } from "react";

const FOOTER_LINKS = [
  { label: "About", note: "Phase 2" },
  { label: "Editorial Policy", note: "Phase 2" },
  { label: "Sources & Corrections", note: "Phase 2" },
  { label: "Privacy", note: "Phase 2" },
  { label: "Terms", note: "Phase 2" },
  { label: "Contact", note: "Phase 2" },
];

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="bg-paper-secondary/60 py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 border-b border-divider pb-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <h2
              className="text-3xl text-ink"
              style={{ fontFamily: "var(--font-masthead)" }}
            >
              News of Tech
            </h2>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">
              The Living Newspaper
            </p>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-ink-muted">
              Don&apos;t just read the news. Experience it. Phase 1 frontend
              demonstration using local mock editorial data.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Masthead &amp; Policies
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-ink-muted">
              {FOOTER_LINKS.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span className="text-ink">{item.label}</span>
                  <span className="rounded-sm border border-divider px-1.5 py-0.5 text-[10px] text-ink-muted">
                    {item.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              Daily Morning Edition
            </h3>
            <p className="mt-2 text-xs text-ink-muted">
              Subscribe for our upcoming Phase 2 morning tech briefing.
            </p>
            {subscribed ? (
              <p className="mt-3 border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-medium text-accent">
                Demo subscription recorded locally. Live delivery launches in
                Phase 2.
              </p>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-3 flex gap-2">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="min-w-0 flex-1 border border-divider bg-paper px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-accent transition-colors cursor-pointer"
                >
                  Join
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <p>© 2026 News of Tech. Phase 1 UI Prototype.</p>
          <p>Mock editorial dataset · Backend integration in Phase 2</p>
        </div>
      </div>
    </footer>
  );
}
