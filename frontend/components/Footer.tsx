import Link from "next/link";
export function Footer() {
  return (
    <footer className="border-t-2 border-ink py-8">
      <div className="mx-auto max-w-7xl flex flex-wrap items-center gap-5 px-5 text-sm">
        <Link
          href="/"
          style={{ fontFamily: "var(--font-masthead)" }}
          className="mr-auto text-3xl"
        >
          News of Tech
        </Link>
        <Link href="/briefing">Daily briefing</Link>
        <Link href="/topics">Topics</Link>
        <Link href="/my-feed">My Feed</Link>
        <Link href="/saved">Reading list</Link>
        <Link href="/account">Account &amp; privacy</Link>
      </div>
    </footer>
  );
}
