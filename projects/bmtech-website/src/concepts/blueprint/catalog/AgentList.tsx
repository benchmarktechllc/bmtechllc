import Link from "next/link";
import type { Agent, BusinessFunction } from "../../../core/content/schema";

export function AgentList({
  agents,
  functions,
}: {
  agents: readonly Agent[];
  functions: readonly BusinessFunction[];
}) {
  const fnName = (id: string) => functions.find((f) => f.id === id)?.name ?? id;
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {agents.map((a) => (
        <li key={a.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
          <p className="font-bp-mono text-xs text-bp-ink-muted">{fnName(a.functionId)}</p>
          <h3 className="mt-1 font-bp-serif text-xl font-semibold">
            <Link
              href={`/blueprint/catalog/agents/${a.slug}`}
              className="inline-flex min-h-11 items-center underline decoration-bp-rule underline-offset-4 hover:decoration-bp-ink"
            >
              {a.name}
            </Link>
          </h3>
          <p className="mt-1 text-bp-ink-muted">{a.summary}</p>
        </li>
      ))}
    </ul>
  );
}
