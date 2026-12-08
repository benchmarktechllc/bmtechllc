import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MissionDetail } from "../../../../concepts/control-room/missions/MissionDetail";
import { caseStudies } from "../../../../content/case-studies";

export const dynamicParams = false;

export function generateStaticParams() {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const study = caseStudies.find((c) => c.slug === slug);
  return { title: study ? study.title : "Mission not found" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const study = caseStudies.find((c) => c.slug === slug);
  if (!study) notFound();
  return <MissionDetail study={study} />;
}
