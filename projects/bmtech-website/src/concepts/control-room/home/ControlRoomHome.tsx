import Link from "next/link";
import { agents } from "../../../content/agents";
import { FleetDashboard } from "../fleet/FleetDashboard";

export function ControlRoomHome() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ control-room --overview</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-5xl">
        Run AI agents like operating software.
      </h1>
      <p className="mt-5 max-w-prose text-lg text-cr-ink-muted">
        BMTech designs, builds and hands over agentic AI that takes on routine work in sales,
        support, finance, operations, HR and IT, with a person reviewing what matters. Watch the
        fleet below, then open any agent and run it.
      </p>
      <p className="mt-6 flex flex-wrap gap-4">
        <Link
          href="/control-room/agents"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 font-semibold text-cr-accent-ink"
        >
          Browse the agent catalog
        </Link>
        <Link
          href="/control-room/deploy"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-5"
        >
          Request deployment
        </Link>
      </p>
      <div className="mt-10">
        <FleetDashboard agents={agents} />
      </div>
    </div>
  );
}
