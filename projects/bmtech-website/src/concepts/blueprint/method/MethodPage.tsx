import Link from "next/link";
import { methodSteps } from "../../../content/method";

export function MethodPage() {
  const steps = [...methodSteps].sort((a, b) => a.order - b.order);
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Method</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        How we work: five steps from first conversation to steady use
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        Each step ends with something you can read, review and keep. People stay in the loop at
        every stage.
      </p>
      <ol aria-label="Method steps" className="mt-10 max-w-3xl space-y-6">
        {steps.map((s) => (
          <li key={s.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
            <p className="font-bp-mono text-sm text-bp-ink-muted">Step {s.order}</p>
            <h2 className="font-bp-serif text-2xl font-semibold">{s.name}</h2>
            <p className="mt-2 text-bp-ink-muted">{s.summary}</p>
            <p className="mt-3">
              <span className="font-semibold">Deliverables:</span> {s.deliverables.join(", ")}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-10 flex flex-wrap gap-4">
        <Link
          href="/blueprint/work"
          className="inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
        >
          See the method in practice
        </Link>
        <Link
          href="/blueprint/insights"
          className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-5"
        >
          Read our insights
        </Link>
      </p>
    </div>
  );
}
