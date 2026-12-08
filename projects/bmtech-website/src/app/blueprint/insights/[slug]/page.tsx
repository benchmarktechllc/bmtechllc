import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleDetail } from "../../../../concepts/blueprint/insights/ArticleDetail";
import { articles } from "../../../../content/articles";

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  return { title: article ? article.title : "Article not found" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();
  return <ArticleDetail article={article} />;
}
