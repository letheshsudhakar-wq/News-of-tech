import Link from "next/link";
import { Suspense } from "react";
import { contextFor } from "@/lib/editorial";
import { STORIES } from "@/lib/mock-news";
import { demo, safeUrl } from "@/lib/integration/api";
import { getArticle, pageMeta, origin } from "@/lib/server-news";
import { ArticleReader } from "@/components/ArticleReader";
export const generateStaticParams = demo
  ? () => STORIES.map((s) => ({ slug: s.slug }))
  : undefined;
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const result = await getArticle((await params).slug);
  if (!result)
    return { title: "Article unavailable", robots: { index: false } };
  const { story: s } = result;
  const meta = pageMeta(s.headline, "/article/" + s.slug);
  return {
    ...meta,
    description: s.summary,
    openGraph: {
      ...meta.openGraph,
      type: "article",
      description: s.summary,
      images: origin
        ? [safeUrl(s.posterImageUrl, origin) ?? origin + "/press-512.png"]
        : [],
      publishedTime: demo ? undefined : s.publishedAt,
      modifiedTime: s.updatedAt,
    },
  };
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <p className="p-10 animate-pulse" role="status">
          Loading article…
        </p>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
async function Content({ params }: Props) {
  const result = await getArticle((await params).slug);
  if (!result)
    return (
      <main className="desk p-10">
        <h1>Article temporarily unavailable</h1>
        <Link href="/">Return to the edition</Link>
      </main>
    );
  const { story: s, related } = result;
  const url = origin + "/article/" + s.slug;
  const json = [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: s.headline,
      description: s.summary,
      datePublished: s.publishedAt,
      dateModified: s.updatedAt,
      mainEntityOfPage: url,
      image: safeUrl(s.posterImageUrl, origin),
      publisher: { "@type": "Organization", name: "News of Tech" },
      citation: s.sourceUrl || undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: origin },
        { "@type": "ListItem", position: 2, name: s.headline, item: url },
      ],
    },
  ];
  return (
    <>
      {!demo && origin && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(json).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <ArticleReader
        key={s.id}
        context={demo ? contextFor(s, STORIES) : undefined}
        story={s}
        relatedStories={related}
      />
    </>
  );
}
