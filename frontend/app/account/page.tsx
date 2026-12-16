import { pageMeta } from "@/lib/server-news";
import { demo, base } from "@/lib/integration/api";
import { EditionShell } from "@/components/EditionShell";
import Reader from "./reader";
export const metadata = pageMeta("Reader account", "/account", true);
export default function AccountPage() {
  const enabled =
    !demo &&
    base &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <EditionShell title="Reader account">
      {enabled ? (
        <Reader />
      ) : (
        <p role="status">
          Account services are not configured. You can browse, follow topics and
          save stories on this device.
        </p>
      )}
      <section>
        <h2>Privacy on this device</h2>
        <p>
          Bookmarks, topic preferences, recent searches, saved editions and
          recent prompts stay in this browser until cleared. Reading history is
          optional in My Feed. Signing out keeps local data. Account transfers
          require an explicit selection.
        </p>
      </section>
    </EditionShell>
  );
}
