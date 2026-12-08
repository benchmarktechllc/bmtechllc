import Link from "next/link";
import { caseStudies } from "../../../content/case-studies";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";
import { missionCode } from "./log";

export const labelClass =
  "inline-block rounded-cr border border-cr-line-strong px-2 py-0.5 font-cr-mono text-xs text-cr-ink-muted";

export function MissionsPage() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ missions --list</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">Missions</h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">
        Short mission logs of the kind of work we do. Every mission is a sample written for this
        prototype; none describes a real client.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {caseStudies.map((c) => (
          <li key={c.id} className="rounded-cr border border-cr-line bg-cr-surface-raised p-5">
            <p className="flex flex-wrap items-center gap-3">
              <span className="font-cr-mono text-sm text-cr-accent">{missionCode(c.id)}</span>
              <IllustrativeLabel className={labelClass} />
            </p>
            <h2 className="mt-2 text-xl font-semibold">
              <Link
                href={`/control-room/missions/${c.slug}`}
                prefetch={false}
                className="inline-flex min-h-11 items-center underline decoration-cr-line-strong underline-offset-4 hover:decoration-cr-ink"
              >
                {c.title}
              </Link>
            </h2>
            <p className="mt-1 text-cr-ink-muted">{c.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
