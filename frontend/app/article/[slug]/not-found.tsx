import Link from "next/link";

export default function ArticleNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
        404 · Dispatch Not Found
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-ink sm:text-4xl">
        This article could not be located.
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        The story may have been moved or is not part of the current Phase 2
        demonstration edition.
      </p>
      <Link
        href="/"
        className="mt-6 bg-ink px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-paper hover:bg-accent transition-colors"
      >
        Return to Today&apos;s Edition
      </Link>
    </main>
  );
}
