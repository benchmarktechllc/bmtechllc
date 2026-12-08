import { agents } from "../../../content/agents";
import { businessFunctions } from "../../../content/functions";
import { industries } from "../../../content/industries";
import { AgentFilters } from "./AgentFilters";

export function AgentsPage() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ agents --list</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        Agent catalog
      </h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">
        Filter the agents by business function and industry, then open one to run its scripted
        console.
      </p>
      <p className="mt-2 font-cr-mono text-sm text-cr-ink-muted">
        Illustrative example: descriptions are sample content, not live products.
      </p>
      <AgentFilters agents={agents} functions={businessFunctions} industries={industries} />
    </div>
  );
}
