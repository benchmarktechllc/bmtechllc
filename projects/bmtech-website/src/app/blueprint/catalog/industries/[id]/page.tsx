import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndustryDetail } from "../../../../../concepts/blueprint/catalog/IndustryDetail";
import { industries } from "../../../../../content/industries";

export const dynamicParams = false;

export function generateStaticParams() {
  return industries.map((i) => ({ id: i.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const industry = industries.find((i) => i.id === id);
  return { title: industry ? industry.name : "Industry not found" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const industry = industries.find((i) => i.id === id);
  if (!industry) notFound();
  return <IndustryDetail industry={industry} />;
}
