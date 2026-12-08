import Link from "next/link";
import { agents } from "../../../content/agents";
import { businessFunctions } from "../../../content/functions";
import { industries } from "../../../content/industries";
import { CatalogFilters } from "./CatalogFilters";

export function CatalogPage() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Catalog</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        The agent catalog
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        Browse the agents by business function and industry. Each page shows the scripted steps the
        agent would follow.
      </p>
      <p className="mt-2 font-bp-mono text-sm text-bp-ink-muted">
        Illustrative example: descriptions are sample content, not live products.
      </p>
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Agents</h2>
      <CatalogFilters agents={agents} functions={businessFunctions} industries={industries} />
      <h2 className="mt-14 font-bp-serif text-2xl font-semibold">Industries</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {industries.map((i) => (
          <li key={i.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
            <h3 className="font-bp-serif text-xl font-semibold">
              <Link
                href={`/blueprint/catalog/industries/${i.id}`}
                className="inline-flex min-h-11 items-center underline decoration-bp-rule underline-offset-4 hover:decoration-bp-ink"
              >
                {i.name}
              </Link>
            </h3>
            <p className="mt-1 text-bp-ink-muted">{i.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
