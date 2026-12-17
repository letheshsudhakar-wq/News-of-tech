"use client";
import { demo } from "@/lib/integration/api";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { entities } from "@/lib/editorial";
import { useEdition } from "@/components/EditionProvider";
import { EditionShell } from "@/components/EditionShell";
import { ShareButton } from "@/components/ShareButton";

function ComparisonTable() {
  const { STORIES } = useEdition();
  const options = demo
    ? entities(STORIES)
    : STORIES.filter((s) => s.category === "ai").map((s) => ({
        id: s.id,
        title: s.headline,
        href: "/article/" + s.slug,
        attributes: {
          Coverage: s.summary,
          Published: s.publishedAt,
          Source: s.sourceName,
        } as Record<string, string>,
      }));
  const [query, set] = useState("");
  const ids =
    useSearchParams().get("stories")?.split(",") ??
    options.slice(0, 2).map((o) => o.id);
  const chosen = options.filter((o) => ids.includes(o.id)).slice(0, 3);
  const matches = options.filter(
    (o) =>
      !chosen.includes(o) &&
      [o.title, ...Object.values(o.attributes)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function update(next: typeof options) {
    window.history.pushState(
      null,
      "",
      "/compare?stories=" + next.map((o) => o.id).join(","),
    );
    set("");
  }
  return (
    <>
      <p>
        {options.length < 2
          ? "Fewer than two compatible AI reports are available."
          : "Compare up to three AI reports."}
        Shaded rows differ.
      </p>
      <div className="flex flex-wrap items-center gap-3 my-5">
        {chosen.map((o) => (
          <button
            key={o.id}
            onClick={() => update(chosen.filter((i) => i !== o))}
          >
            Remove {o.title} ×
          </button>
        ))}
        <ShareButton title="Compare AI coverage" />
      </div>
      {chosen.length < 3 && (
        <div className="flex gap-2 flex-wrap">
          <input
            type="search"
            aria-label="Find coverage"
            placeholder="Find coverage…"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          {matches.map((o) => (
            <button key={o.id} onClick={() => update([...chosen, o])}>
              + {o.title}
            </button>
          ))}
          {!matches.length && <p>No matching coverage.</p>}
        </div>
      )}
      {chosen.length < 2 ? (
        <p role="status">Select at least two stories to compare.</p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="AI coverage comparison"
          className="overflow-auto mt-6"
        >
          <table className="w-full text-left">
            <thead>
              <tr>
                <th>Source stories</th>
                {chosen.map((o) => (
                  <th scope="col" key={o.id}>
                    <Link href={o.href}>{o.title} ↗</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.keys(chosen[0].attributes).map((k) => (
                <tr
                  key={k}
                  className={
                    new Set(chosen.map((o) => o.attributes[k])).size > 1
                      ? "bg-paper-secondary/40"
                      : ""
                  }
                >
                  <th scope="row">{k}</th>
                  {chosen.map((o) => (
                    <td className="min-w-52" key={o.id}>
                      {o.attributes[k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
export default function Compare() {
  return (
    <EditionShell title="Compare AI coverage">
      <Suspense fallback={<p>Loading comparison…</p>}>
        <ComparisonTable />
      </Suspense>
    </EditionShell>
  );
}
