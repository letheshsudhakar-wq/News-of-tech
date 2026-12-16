"use client";
import { demo } from "@/lib/integration/api";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEdition } from "@/components/EditionProvider";
import { coverage, editions } from "@/lib/editorial";
import { useSavedStories, useUserPreferences } from "@/lib/storage";
import { ArticleAudioPlayer } from "@/components/Audio";
import { ShareButton } from "@/components/ShareButton";
import { SaveButton } from "@/components/SaveButton";
import { EditionShell } from "@/components/EditionShell";
import EditorialChart from "@/components/EditorialChart";

const desks: Record<string, string[]> = {
  "AI and emerging technology": ["ai", "evs-robotics"],
  "Startups and funding": ["startups"],
  "Industry developments": [
    "technology",
    "big-tech",
    "cybersecurity",
    "gadgets",
  ],
  "Research and innovation": ["science-space"],
};
function Briefing() {
  const { STORIES } = useEdition();
  const archive = editions(STORIES);
  const dataset = coverage(STORIES);
  const date = useSearchParams().get("date") ?? archive[0]?.date;
  const day = archive.find((d) => d.date === date);
  const [personal, set] = useState(false);
  const { preferences: p } = useUserPreferences();
  const { savedIds, toggleSave } = useSavedStories();
  const items = STORIES.filter(
    (s) =>
      day?.ids.includes(s.id) &&
      (!personal ||
        (!p.excludedTopics.includes(s.category) &&
          (!p.followedTopics.length || p.followedTopics.includes(s.category)))),
  );
  const text = items.map((s) => s.headline + ". " + s.summary).join(" ");
  return (
    <>
      <div className="flex items-center flex-wrap gap-3">
        <select
          aria-label="Edition date"
          value={date}
          onChange={(e) =>
            window.history.pushState(
              null,
              "",
              "/briefing?date=" + e.target.value,
            )
          }
        >
          {!day && <option value={date}>Unavailable</option>}
          {archive.map((d) => (
            <option key={d.date}>{d.date}</option>
          ))}
        </select>
        <button aria-pressed={personal} onClick={() => set(!personal)}>
          My topics
        </button>
        <ShareButton title={"Daily briefing " + date} />
      </div>
      <p className="mt-3">
        {demo ? "Sample archive" : "Compiled from available reports"}
        {day &&
          " · Latest publication " +
            day.updated.replace("T", " ").slice(0, 16) +
            (demo ? " IST" : " UTC")}
      </p>
      {!items.length ? (
        <p role="status">No stories for this date and selection.</p>
      ) : (
        <>
          <section>
            <h2>Essential stories</h2>
            <p>About {Math.ceil(text.split(/\s+/).length / 200)} min read</p>
            <ArticleAudioPlayer
              track={{
                title: (demo ? "Sample briefing · " : "Briefing · ") + date,
                text,
              }}
            />
            <ol>
              {items.map((s) => (
                <li key={s.id}>
                  <a
                    href={"#" + s.id}
                    onClick={() => {
                      const item = document.getElementById(s.id);
                      if (item instanceof HTMLDetailsElement) item.open = true;
                    }}
                  >
                    {s.headline}
                  </a>
                </li>
              ))}
            </ol>
          </section>
          {Object.entries(desks).map(([name, cats]) => {
            const group = items.filter((s) => cats.includes(s.category));
            return group.length ? (
              <section key={name}>
                <h2>{name}</h2>
                {group.map((s) => (
                  <details key={s.id} id={s.id}>
                    <summary>{s.headline}</summary>
                    <p>{s.summary}</p>
                    <div className="flex gap-4 items-center">
                      <Link href={"/article/" + s.slug}>Full article →</Link>
                      <SaveButton
                        label={s.headline}
                        isSaved={savedIds.includes(s.id)}
                        onToggle={() => toggleSave(s.id)}
                      />
                    </div>
                  </details>
                ))}
              </section>
            ) : null;
          })}
          {demo && (
            <section>
              <h2>What to watch</h2>
              <p>
                What evidence would show that {items[0].tags[0]} can work at
                scale? Look for independent testing and deployment costs.
              </p>
            </section>
          )}
        </>
      )}
      <EditorialChart data={dataset} />
    </>
  );
}
export default function Page() {
  return (
    <EditionShell title="Daily briefing">
      <Suspense fallback={<p>Loading edition…</p>}>
        <Briefing />
      </Suspense>
    </EditionShell>
  );
}
