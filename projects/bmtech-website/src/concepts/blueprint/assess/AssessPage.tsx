import { AssessFlow } from "./AssessFlow";

export function AssessPage() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Assess</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        Assess your automation case
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        Start with a quick return-on-investment estimate. Everything stays on this device.
      </p>
      <AssessFlow />
    </div>
  );
}
