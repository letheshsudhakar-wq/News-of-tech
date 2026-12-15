import { Suspense } from "react";
import { contextFor } from "@/lib/editorial";
import { notFound } from "next/navigation";
import { STORIES } from "@/lib/mock-news";
import { ArticleReader } from "@/components/ArticleReader";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return STORIES.map((story) => ({ slug: story.slug }));
}

export default function ArticlePage(props: ArticlePageProps) {
  return (
    <Suspense
      fallback={
        <p className="animate-pulse p-10" role="status">
          Loading article...
        </p>
      }
    >
      <ArticleContent {...props} />
    </Suspense>
  );
}
async function ArticleContent({ params }: ArticlePageProps) {
  const { slug } = await params;
  const story = STORIES.find((s) => s.slug === slug);

  if (!story) {
    notFound();
  }

  const relatedStories = STORIES.filter((s) => s.id !== story.id);

  return (
    <ArticleReader
      key={story.id}
      context={contextFor(story, STORIES)}
      story={story}
      relatedStories={relatedStories}
    />
  );
}
