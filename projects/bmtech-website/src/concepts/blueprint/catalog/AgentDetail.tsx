import Link from "next/link";
import { caseStudies } from "../../../content/case-studies";
import { businessFunctions } from "../../../content/functions";
import { industries } from "../../../content/industries";
import type { Agent } from "../../../core/content/schema";
import { caseStudiesForAgent } from "../../../core/work";
import { AgentRunDemo } from "./AgentRunDemo";

export function AgentDetail({ agent }: { agent: Agent }) {
  const fn = businessFunctions.find((f) => f.id === agent.functionId);
  const related = caseStudiesForAgent(caseStudies, agent.id);
  const its = industries.filter((i) => agent.industryIds.includes(i.id));
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">
        <Link href="/blueprint/catalog" className="underline">
          Blueprint / Catalog
        </Link>{" "}
        / {fn?.name}
      </p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold">
        {agent.name}
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">{agent.summary}</p>
      <p className="mt-2 font-bp-mono text-sm text-bp-ink-muted">
        Illustrative example: sample content, not a live product.
      </p>
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Industries</h2>
      <ul className="mt-4 flex flex-wrap gap-3">
        {its.map((i) => (
          <li key={i.id}>
            <Link
              href={`/blueprint/catalog/industries/${i.id}`}
              className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-4"
            >
              {i.name}
            </Link>
          </li>
        ))}
      </ul>
      <AgentRunDemo agent={agent} />
      {related.length > 0 ? (
        <section>
          <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Related case studies</h2>
          <ul className="mt-4 space-y-2">
            {related.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/blueprint/work/${c.slug}`}
                  className="inline-flex min-h-11 items-center underline"
                >
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
