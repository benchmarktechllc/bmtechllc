import Link from "next/link";
import { businessFunctions } from "../../../content/functions";
import { caseStudies } from "../../../content/case-studies";
import { industries } from "../../../content/industries";
import type { Agent } from "../../../core/content/schema";
import { caseStudiesForAgent } from "../../../core/work";
import { RunConsole } from "./RunConsole";

export function AgentDetail({ agent }: { agent: Agent }) {
  const fn = businessFunctions.find((f) => f.id === agent.functionId);
  const its = industries.filter((i) => agent.industryIds.includes(i.id));
  const related = caseStudiesForAgent(caseStudies, agent.id);
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-ink-muted">
        <Link href="/control-room/agents" prefetch={false} className="underline">
          All agents
        </Link>{" "}
        / {fn?.name}
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        {agent.name}
      </h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">{agent.summary}</p>
      <p className="mt-2 font-cr-mono text-sm text-cr-ink-muted">
        Illustrative example: sample content, not a live product.
      </p>
      <h2 className="mt-8 text-xl font-semibold">Industries</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {its.map((i) => (
          <li
            key={i.id}
            className="rounded-cr border border-cr-line-strong px-3 py-1 font-cr-mono text-sm"
          >
            {i.name}
          </li>
        ))}
      </ul>
      <RunConsole agent={agent} />
      {related.length > 0 ? (
        <section aria-labelledby="related-missions-h" className="mt-10">
          <h2 id="related-missions-h" className="text-xl font-semibold">
            Related missions
          </h2>
          <ul className="mt-3 space-y-1">
            {related.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/control-room/missions/${c.slug}`}
                  prefetch={false}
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
