import { EXPLORE_TOPICS } from "@/lib/mock-news";
import { TopicDetailClient } from "@/components/TopicDetailClient";

interface TopicDetailPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return EXPLORE_TOPICS.map((t) => ({ slug: t.slug }));
}

export default async function TopicDetailPage({ params }: TopicDetailPageProps) {
  const { slug } = await params;
  return <TopicDetailClient slug={slug} />;
}
