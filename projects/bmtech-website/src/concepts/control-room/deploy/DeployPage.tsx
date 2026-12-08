import { DeployFlow } from "./DeployFlow";

export function DeployPage() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ deploy --request</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        Deployment request
      </h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">
        Start with a quick impact estimate. Everything stays on this device.
      </p>
      <DeployFlow />
    </div>
  );
}
