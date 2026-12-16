import { Suspense } from "react";
import { notFound } from "next/navigation";
import { TopicDetailClient } from "@/components/TopicDetailClient";
import { EditionProvider } from "@/components/EditionProvider";
import { getEdition, pageMeta } from "@/lib/server-news";
import { demo, search, message, validSlug } from "@/lib/integration/api";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  return pageMeta(
    slug.replaceAll("-", " "),
    "/topics/" + encodeURIComponent(slug),
  );
}
export default function TopicPage(props: Props) {
  return (
    <Suspense fallback={<p>Loading topic…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
async function Content({ params }: Props) {
  const { slug } = await params;
  if (!validSlug(slug)) notFound();
  const data = await getEdition();
  const topic = data.EXPLORE_TOPICS.find(
    (t) => t.slug === slug || t.categoryId === slug,
  );
  if (!topic && !data.problem) notFound();
  let value = data;
  if (!demo && topic)
    try {
      value = { ...data, STORIES: (await search("", topic.title, 0)).items };
    } catch (e) {
      value = { ...data, problem: message(e) };
    }
  return (
    <EditionProvider data={value}>
      <TopicDetailClient slug={slug} />
    </EditionProvider>
  );
}
