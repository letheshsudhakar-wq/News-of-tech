import Link from "next/link";
export function EditionShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="desk mx-auto max-w-5xl px-5 pb-20">
      <nav className="flex items-center flex-wrap gap-5 border-b-2 border-ink py-4 mb-8">
        <Link
          href="/"
          style={{ fontFamily: "var(--font-masthead)" }}
          className="text-2xl mr-auto"
        >
          News of Tech
        </Link>
        <Link href="/briefing">Briefing</Link>
        <Link href="/compare">Compare</Link>
        <Link href="/my-feed">My Feed</Link>
      </nav>
      <small>News of Tech · Sample archive</small>
      <h1 className="font-serif font-bold text-4xl mb-5">{title}</h1>
      {children}
    </main>
  );
}
