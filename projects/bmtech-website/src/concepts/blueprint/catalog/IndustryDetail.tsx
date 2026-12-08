import Link from "next/link";
import { agents } from "../../../content/agents";
import type { Industry } from "../../../core/content/schema";

export function IndustryDetail({ industry }: { industry: Industry }) {
  const its = agents.filter((a) => a.industryIds.includes(industry.id));
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">
        <Link href="/blueprint/catalog" className="underline">
          Blueprint / Catalog
        </Link>{" "}
        / Industries
      </p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold">
        {industry.name}
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">{industry.summary}</p>
      <p className="mt-2 font-bp-mono text-sm text-bp-ink-muted">
        Illustrative example: sample content, not a real client.
      </p>
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Common pain points</h2>
      <ul className="mt-4 list-disc space-y-1 pl-5">
        {industry.painPoints.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Agents for {industry.name}</h2>
      <ul className="mt-4 space-y-2">
        {its.map((a) => (
          <li key={a.id}>
            <Link
              href={`/blueprint/catalog/agents/${a.slug}`}
              className="inline-flex min-h-11 items-center underline"
            >
              {a.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
