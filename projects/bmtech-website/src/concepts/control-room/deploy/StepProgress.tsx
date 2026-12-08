import { FLOW_STEPS, type FlowStep } from "../../../core/flow";
import { STEP_TITLES } from "./titles";

export function StepProgress({ step }: { step: FlowStep }) {
  const at = FLOW_STEPS.indexOf(step);
  return (
    <ol
      aria-label="Progress"
      className="mt-8 flex flex-wrap gap-x-5 gap-y-1 font-cr-mono text-sm text-cr-ink-muted"
    >
      {FLOW_STEPS.map((s, i) => (
        <li
          key={s}
          aria-current={i === at ? "step" : undefined}
          className={i === at ? "font-semibold text-cr-ink" : ""}
        >
          {i + 1}. {STEP_TITLES[s]}
        </li>
      ))}
    </ol>
  );
}
