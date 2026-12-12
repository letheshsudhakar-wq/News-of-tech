import { notFound } from "next/navigation";
import { STORIES } from "@/lib/mock-news";
import { ArticleReader } from "@/components/ArticleReader";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return STORIES.map((story) => ({ slug: story.slug }));
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const story = STORIES.find((s) => s.slug === slug);

  if (!story) {
    notFound();
  }

  const relatedStories = STORIES.filter((s) => s.id !== story.id).slice(0, 3);

  return <ArticleReader story={story} relatedStories={relatedStories} />;
}
