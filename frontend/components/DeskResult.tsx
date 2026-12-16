"use client";
import Link from "next/link";
import { useState } from "react";
import type { Story } from "@/lib/types";
import { demo } from "@/lib/integration/api";
import { localEditions, editionsKey, account } from "@/lib/integration/reader";
import { useSavedStories } from "@/lib/storage";
import { LivingVisualCard } from "./LivingVisualCard";
import { SaveButton } from "./SaveButton";
export interface Result {
  items: Story[];
  llm: boolean;
  received: string;
}
export function DeskResult({ result }: { result: Result }) {
  const { items, llm, received } = result;
  const [feedback, set] = useState("");
  const { savedIds, toggleSave } = useSavedStories();
  if (!items.length)
    return (
      <p role="status">
        No published stories matched. Try broadening the prompt.
      </p>
    );
  const title = "Personal edition · " + items[0].categoryLabel;
  const ids = items.map((s) => s.id),
    slugs = items.map((s) => s.slug);
  function save() {
    try {
      localStorage.setItem(
        editionsKey,
        JSON.stringify(
          [
            { title, ids, slugs, saved: new Date().toISOString() },
            ...localEditions().filter((d) => d.slugs.join() !== slugs.join()),
          ].slice(0, 20),
        ),
      );
      set("Edition saved on this device.");
    } catch {
      set("Device storage unavailable.");
    }
  }
  async function share() {
    const text = [
      title,
      ...items.map(
        (s) => s.headline + " " + location.origin + "/article/" + s.slug,
      ),
    ].join("\n");
    try {
      if (navigator.share) await navigator.share({ title, text });
      else {
        await navigator.clipboard.writeText(text);
        set("Public article links copied.");
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        window.prompt("Copy public article links", text);
    }
  }
  return (
    <section className="desk mt-6 pt-4 border-t border-ink">
      <small>
        {demo
          ? "Sample selection"
          : llm
            ? "AI-assisted topic selection"
            : "Filter-based selection"}{" "}
        · Received {received}
      </small>
      <h3 className="text-3xl font-serif font-bold">{title}</h3>
      <p>
        {items.length} reports from{" "}
        {new Set(items.map((s) => s.sourceName)).size} sources. Start with the
        lead story, then explore the related coverage.
      </p>
      <div className="flex flex-wrap my-3 gap-2">
        <button onClick={save}>Save edition</button>
        {!demo && (
          <button
            onClick={async () => {
              try {
                await account("save", { name: title, ids });
                set("Saved to account.");
              } catch {
                set("Account save failed. Check your sign-in.");
              }
            }}
          >
            Save to account
          </button>
        )}
        <button onClick={share}>Share articles</button>
        <Link href="/saved">Saved editions</Link>
      </div>
      <p role="status">{feedback}</p>
      {[
        "Lead story",
        ...new Set(items.slice(1).map((s) => s.categoryLabel)),
      ].map((name, i) => (
        <section key={i + name}>
          <h4 className="font-bold">{name}</h4>
          <div className={i ? "grid gap-5 md:grid-cols-2" : ""}>
            {(i
              ? items.slice(1).filter((s) => s.categoryLabel === name)
              : items.slice(0, 1)
            ).map((s) => (
              <article key={s.id} className="my-3">
                {s.motionVideoUrl ? (
                  <LivingVisualCard
                    story={s}
                    isSaved={savedIds.includes(s.id)}
                    onToggleSave={toggleSave}
                  />
                ) : (
                  <>
                    <Link
                      className="font-serif text-xl"
                      href={"/article/" + s.slug}
                    >
                      {s.headline}
                    </Link>
                    <p>{s.quickRead}</p>
                    <SaveButton
                      isSaved={savedIds.includes(s.id)}
                      onToggle={() => toggleSave(s.id)}
                      label={s.headline}
                    />
                  </>
                )}{" "}
                {s.sourceUrl.startsWith("https:") ? (
                  <a href={s.sourceUrl} rel="noreferrer" target="_blank">
                    {s.sourceName}
                  </a>
                ) : (
                  s.sourceName
                )}{" "}
                · {s.publishedAt}
              </article>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}
