import type { FleetState } from "./fleet";

const LABEL: Record<FleetState, string> = { idle: "Idle", running: "Running", done: "Done" };
const DOT: Record<FleetState, string> = {
  idle: "bg-cr-line-strong",
  running: "bg-cr-accent",
  done: "bg-cr-warn",
};

/** State shown as a dot plus text, so colour is never the only signal. */
export function FleetIndicator({ state }: { state: FleetState }) {
  return (
    <span className="inline-flex items-center gap-2 font-cr-mono text-sm">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${DOT[state]}`} />
      {LABEL[state]}
    </span>
  );
}
