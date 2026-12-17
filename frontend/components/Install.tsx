"use client";
import { demo } from "@/lib/integration/api";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
interface Prompt extends Event {
  prompt(): Promise<void>;
}
export function Install() {
  const path = usePathname();
  const [prompt, offer] = useState<Prompt>(),
    [ios, guide] = useState(false),
    [offline, mark] = useState(false),
    [message, set] = useState("");
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault();
      offer(e as Prompt);
    };
    const update = () => mark(!navigator.onLine);
    const init = window.setTimeout(() => {
      update();
      guide(
        (/iPhone|iPad/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" &&
            navigator.maxTouchPoints > 1)) &&
          !matchMedia("(display-mode: standalone)").matches,
      );
    }, 0);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js?edition=" + (demo ? "sample" : "public"), {
          updateViaCache: "none",
        })
        .then(async () => {
          const worker = (await navigator.serviceWorker.ready).active;
          if (!demo) return;
          const paths = performance
            .getEntriesByType("resource")
            .map((r) => r.name)
            .filter(
              (name) =>
                name.startsWith(location.origin + "/_next/static/") ||
                name.startsWith(location.origin + "/images/"),
            );
          worker?.postMessage({
            type: "warm",
            paths: [path, ...new Set(paths)],
          });
        })
        .catch(() => set("Offline access unavailable"));
    }
    return () => {
      clearTimeout(init);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [path]);
  return (
    <div className="text-center text-xs">
      {offline && (
        <p role="status" className="sticky top-0 bg-ink text-paper py-2">
          Offline · Saved copy may be outdated
        </p>
      )}
      {message}
      {prompt ? (
        <button
          className="p-2 underline"
          onClick={() => {
            prompt.prompt().catch(() => set("Install unavailable"));
            offer(undefined);
          }}
        >
          Install News of Tech
        </button>
      ) : (
        ios && (
          <details>
            <summary>Install News of Tech</summary>In Safari, tap Share, then
            Add to Home Screen.
          </details>
        )
      )}
    </div>
  );
}
