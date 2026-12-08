import Link from "next/link";
import { agents } from "../../../content/agents";
import { industries } from "../../../content/industries";
import type { CaseStudy } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-bp border border-bp-rule px-2 py-0.5 font-bp-mono text-xs text-bp-ink-muted";

export function CaseStudyDetail({ study }: { study: CaseStudy }) {
  const industry = industries.find((i) => i.id === study.industryId);
  const used = agents.filter((a) => study.agentIds.includes(a.id));
  const sections = [
    ["The challenge", study.challenge],
    ["The approach", study.approach],
    ["The outcome", study.outcome],
  ] as const;
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">
        <Link href="/blueprint/work" className="underline">
          Blueprint / Work
        </Link>{" "}
        / Case study
      </p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold">
        {study.title}
      </h1>
      <p className="mt-3">
        <IllustrativeLabel className={labelClass} />
      </p>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">{study.summary}</p>
      {sections.map(([h, text]) => (
        <section key={h}>
          <h2 className="mt-10 font-bp-serif text-2xl font-semibold">{h}</h2>
          <p className="mt-3 max-w-prose">{text}</p>
        </section>
      ))}
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Agents involved</h2>
      <ul className="mt-4 flex flex-wrap gap-3">
        {used.map((a) => (
          <li key={a.id}>
            <Link
              href={`/blueprint/catalog/agents/${a.slug}`}
              className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-4"
            >
              {a.name}
            </Link>
          </li>
        ))}
      </ul>
      {industry ? (
        <p className="mt-8">
          Industry:{" "}
          <Link
            href={`/blueprint/catalog/industries/${industry.id}`}
            className="inline-flex min-h-11 items-center underline"
          >
            {industry.name}
          </Link>
        </p>
      ) : null}
      <p className="mt-4">
        <Link
          href="/blueprint/work/#credibility"
          className="inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
        >
          Check our credibility
        </Link>
      </p>
    </div>
  );
}
