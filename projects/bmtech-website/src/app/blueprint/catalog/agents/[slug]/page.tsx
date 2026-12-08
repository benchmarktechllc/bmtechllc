import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentDetail } from "../../../../../concepts/blueprint/catalog/AgentDetail";
import { agents } from "../../../../../content/agents";

export const dynamicParams = false;

export function generateStaticParams() {
  return agents.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const agent = agents.find((a) => a.slug === slug);
  return { title: agent ? agent.name : "Agent not found" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const agent = agents.find((a) => a.slug === slug);
  if (!agent) notFound();
  return <AgentDetail agent={agent} />;
}
