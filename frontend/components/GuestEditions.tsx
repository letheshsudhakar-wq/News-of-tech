"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  account,
  localEditions,
  editionsKey,
  type LocalEdition,
} from "@/lib/integration/reader";
import { demo, validSlug } from "@/lib/integration/api";
export function GuestEditions() {
  const [notice, say] = useState("");
  const [items, set] = useState<LocalEdition[]>([]);
  useEffect(() => {
    const t = setTimeout(() => set(localEditions()), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="desk py-4">
      <Link href="/account">Account editions and sync</Link>
      <p role="status">{notice}</p>
      {items.length > 0 && <h2>Saved editions on this device</h2>}
      {items.map((d) => (
        <details key={d.saved}>
          <summary>
            {d.title} · {d.saved}
          </summary>
          {d.slugs.filter(validSlug).map((s) => (
            <Link key={s} href={"/article/" + s} className="block">
              {s.replaceAll("-", " ")}
            </Link>
          ))}
          {!demo && (
            <button
              onClick={async () => {
                try {
                  await account("save", { ids: d.ids, name: d.title });
                  say("Copied to account.");
                } catch {
                  say("Unable to copy. Check your account.");
                }
              }}
            >
              Copy to account
            </button>
          )}
          <button
            onClick={() => {
              const next = items.filter((e) => e !== d);
              localStorage.setItem(editionsKey, JSON.stringify(next));
              set(next);
            }}
          >
            Remove edition
          </button>
        </details>
      ))}
    </section>
  );
}
