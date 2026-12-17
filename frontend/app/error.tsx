"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="desk max-w-3xl mx-auto p-8">
      <h1 className="font-serif text-3xl">This page could not load</h1>
      <button onClick={reset}>Try again</button>{" "}
      <Link href="/">Return to the edition</Link>
    </main>
  );
}
