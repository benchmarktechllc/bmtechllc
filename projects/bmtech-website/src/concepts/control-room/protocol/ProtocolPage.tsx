import Link from "next/link";
import { methodSteps } from "../../../content/method";
import { Pipeline } from "./Pipeline";

export function ProtocolPage() {
  const steps = [...methodSteps].sort((a, b) => a.order - b.order);
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ protocol --stages</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        Protocol: five stages from first conversation to steady use
      </h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">
        Each stage ends with something you can read, review and keep. People stay in the loop at
        every stage.
      </p>
      <Pipeline steps={steps} />
      <p className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/control-room/missions"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 text-cr-accent-ink"
        >
          See the protocol in missions
        </Link>
        <Link
          href="/control-room/intel"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-5"
        >
          Read the intel
        </Link>
      </p>
    </div>
  );
}
