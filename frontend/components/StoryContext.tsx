"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { TimelineEvent, Intelligence, contextFor } from "@/lib/editorial";
const Chart = dynamic(() => import("./EditorialChart"), {
  loading: () => (
    <p role="status" className="h-60 animate-pulse">
      Loading chart…
    </p>
  ),
});
export function StoryTimeline({ events }: { events: TimelineEvent[] }) {
  const [expanded, set] = useState(false);
  const ordered = [...events].sort(
    (a, b) => Date.parse(a.date) - Date.parse(b.date),
  );
  const latest = ordered.filter((t) => !t.upcoming).at(-1);
  if (!ordered.length) return null;
  return (
    <section>
      <div className="flex flex-wrap justify-between items-center">
        <h2>Coverage timeline</h2>
        <button aria-pressed={expanded} onClick={() => set(!expanded)}>
          {expanded ? "Compact" : "Expand all"}
        </button>
      </div>
      <ol className="border-l border-divider pl-5">
        {ordered.map((t) => (
          <li key={t.href + t.date + t.headline}>
            <details key={String(expanded)} open={expanded}>
              <summary>
                <span className="text-accent text-xs block">
                  {t.upcoming
                    ? "Confirmed upcoming · "
                    : t === latest
                      ? "Latest · "
                      : ""}
                  <time dateTime={t.date}>
                    {new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    }).format(new Date(t.date)) + " IST"}
                  </time>
                </span>
                {t.headline}
              </summary>
              <p>{t.description}</p>
              <Link href={t.href}>{t.source} ↗</Link>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
export function StoryIntelligence({ data: d }: { data: Intelligence }) {
  return (
    <section>
      <h2>Story intelligence</h2>
      {Object.entries({
        "What happened? · Sample reporting": d.report,
        "Why does it matter? · Analysis": d.importance,
        "Who is affected? · Analysis": d.affected,
        "Industry implications · Analysis": d.implications,
        "Key technologies": d.technologies.join(" · "),
        "What to watch next": d.watch,
      }).map(([label, value]) => (
        <details key={label}>
          <summary>{label}</summary>
          <p>{value}</p>
          {value === d.report &&
            d.references
              .filter((r) => r.href === d.reportHref)
              .map((r) => (
                <Link className="block" key={r.href} href={r.href}>
                  {r.label}
                </Link>
              ))}
        </details>
      ))}
      <details>
        <summary>Terminology</summary>
        {Object.entries(d.glossary).map(([k, v]) => (
          <p key={k}>
            <strong>{k}</strong> — {v}
          </p>
        ))}
      </details>
      <details>
        <summary>Sources and references</summary>
        {d.references.map((r) => (
          <Link className="block" key={r.href} href={r.href}>
            {r.label}
          </Link>
        ))}
      </details>
      <Link href="/topics/ai">Explore AI</Link> ·{" "}
      <Link href="/compare">Compare coverage</Link>
    </section>
  );
}
export function StoryContext({
  data,
}: {
  data: NonNullable<ReturnType<typeof contextFor>>;
}) {
  return (
    <aside className="desk mx-auto max-w-2xl mt-10">
      <small>Sample edition · Publication history and commentary</small>
      <StoryTimeline events={data.timeline} />
      <StoryIntelligence data={data.intelligence} />
      <Chart data={data.chart} />
    </aside>
  );
}
