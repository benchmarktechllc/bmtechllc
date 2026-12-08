import Link from "next/link";
import { agents } from "../../../content/agents";
import { businessFunctions } from "../../../content/functions";
import { SystemsMap } from "./SystemsMap";
import { buildSystemsMap } from "./systems-map";

const departments = buildSystemsMap(businessFunctions, agents);

export function BlueprintHome() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Overview</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        AI agents for the work your teams repeat, designed like engineered systems.
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        BMTech designs, builds and hands over agentic AI that takes on routine work in sales,
        support, finance, operations, HR and IT, with a person reviewing what matters.
      </p>
      <p className="mt-6 flex flex-wrap gap-4">
        <Link
          href="/blueprint/catalog"
          // remove prefetch={false} when the target page lands: Slices 8-12
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
        >
          Browse the catalog
        </Link>
        <Link
          href="/blueprint/assess"
          // remove prefetch={false} when the target page lands: Slices 8-12
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-5"
        >
          Estimate your return
        </Link>
      </p>
      <SystemsMap departments={departments} />
    </div>
  );
}
