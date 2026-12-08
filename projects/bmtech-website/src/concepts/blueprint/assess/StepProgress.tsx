import { FLOW_STEPS, type FlowStep } from "../../../core/flow";
import { STEP_TITLES } from "./useAssessFlow";

export function StepProgress({ step }: { step: FlowStep }) {
  const at = FLOW_STEPS.indexOf(step);
  return (
    <ol
      aria-label="Progress"
      className="mt-8 flex flex-wrap gap-x-5 gap-y-1 font-bp-mono text-sm text-bp-ink-muted"
    >
      {FLOW_STEPS.map((s, i) => (
        <li
          key={s}
          aria-current={i === at ? "step" : undefined}
          className={i === at ? "font-semibold text-bp-ink" : ""}
        >
          {i + 1}. {STEP_TITLES[s]}
        </li>
      ))}
    </ol>
  );
}
