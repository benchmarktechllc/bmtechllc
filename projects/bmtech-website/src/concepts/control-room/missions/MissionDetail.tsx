import Link from "next/link";
import { agents } from "../../../content/agents";
import { industries } from "../../../content/industries";
import type { CaseStudy } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";
import { missionCode, missionLog } from "./log";

const labelClass =
  "inline-block rounded-cr border border-cr-line-strong px-2 py-0.5 font-cr-mono text-xs text-cr-ink-muted";

export function MissionDetail({ study }: { study: CaseStudy }) {
  const industry = industries.find((i) => i.id === study.industryId);
  const used = agents.filter((a) => study.agentIds.includes(a.id));
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-ink-muted">
        <Link href="/control-room/missions" prefetch={false} className="underline">
          All missions
        </Link>{" "}
        / {missionCode(study.id)}
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        {study.title}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-3">
        <span className="font-cr-mono text-sm text-cr-accent">{missionCode(study.id)}</span>
        <IllustrativeLabel className={labelClass} />
      </p>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">{study.summary}</p>
      <ol aria-label="Mission log" className="mt-8 max-w-3xl space-y-4">
        {missionLog(study).map((e) => (
          <li
            key={e.phase}
            className="rounded-cr border border-cr-line bg-cr-surface-raised p-5 font-cr-mono"
          >
            <p className="text-sm text-cr-accent">{e.phase}</p>
            <p className="mt-2 font-cr-sans">{e.text}</p>
          </li>
        ))}
      </ol>
      <h2 className="mt-8 text-xl font-semibold">Agents deployed</h2>
      <ul className="mt-3 flex flex-wrap gap-3">
        {used.map((a) => (
          <li key={a.id}>
            <Link
              href={`/control-room/agents/${a.slug}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-4"
            >
              {a.name}
            </Link>
          </li>
        ))}
      </ul>
      {industry ? (
        <p className="mt-6 font-cr-mono text-sm text-cr-ink-muted">Industry: {industry.name}</p>
      ) : null}
      <p className="mt-6">
        <Link
          href="/control-room/intel#credibility"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 text-cr-accent-ink"
        >
          Check our credibility
        </Link>
      </p>
    </div>
  );
}
