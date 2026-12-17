import { Suspense } from "react";
import { getEdition } from "@/lib/server-news";
import { EditionProvider } from "./EditionProvider";
async function Load({ children }: { children: React.ReactNode }) {
  return (
    <EditionProvider data={await getEdition()}>{children}</EditionProvider>
  );
}
export function EditionBoundary({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-10 animate-pulse">
          Loading edition…
        </p>
      }
    >
      <Load>{children}</Load>
    </Suspense>
  );
}
