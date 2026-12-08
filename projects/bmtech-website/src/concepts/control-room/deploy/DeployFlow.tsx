"use client";

import { AssessmentStep } from "./AssessmentStep";
import { ConfirmedStep } from "./ConfirmedStep";
import { IntakeStep } from "./IntakeStep";
import { ResultStep } from "./ResultStep";
import { RoiStep } from "./RoiStep";
import { ScheduleStep } from "./ScheduleStep";
import { StepProgress } from "./StepProgress";
import { btn } from "./ui";
import { useDeployFlow } from "./useDeployFlow";

export function DeployFlow() {
  const f = useDeployFlow();
  // Destructured: the React lint rule treats `f` as a ref object when `f.x` is passed to `ref`.
  const { registerHeading } = f;
  const confirmedSlot = f.restored ? f.slots.find((s) => s.id === f.restored?.slotId) : undefined;
  return (
    <div className="mt-6">
      <div role="status">
        {f.showNotice && (
          <div className="mb-6 max-w-prose rounded-cr border border-cr-line-strong bg-cr-surface-raised p-4">
            <p>Your browser is not saving data, so progress will be lost when you reload.</p>
            <button type="button" onClick={f.dismissNotice} className={`${btn} mt-3`}>
              Dismiss
            </button>
          </div>
        )}
      </div>
      <div data-testid="live-region" role="status" aria-live="polite" className="sr-only">
        {f.live}
      </div>
      <StepProgress step={f.step} />
      {f.step === "roi" && (
        <RoiStep
          key={f.resetKey}
          roi={f.roi}
          setRoiField={f.setRoiField}
          registerHeading={registerHeading}
          onContinue={() => f.go("intake")}
        />
      )}
      {f.step === "intake" && (
        <IntakeStep
          intake={f.intake}
          setIntake={f.setIntake}
          registerHeading={registerHeading}
          onBack={() => f.go("roi")}
          onContinue={() => f.go("assessment")}
        />
      )}
      {f.step === "assessment" && (
        <AssessmentStep
          answers={f.answers}
          setAnswer={f.setAnswer}
          registerHeading={registerHeading}
          onBack={() => f.go("intake")}
          onSubmit={() => f.go("result")}
        />
      )}
      {f.step === "result" && f.scored.ok && (
        <ResultStep
          result={f.scored.value}
          intake={f.intake}
          registerHeading={registerHeading}
          onEdit={() => f.go("assessment")}
          onBook={() => f.go("schedule")}
        />
      )}
      {f.step === "schedule" && (
        <ScheduleStep
          slots={f.slots}
          initialSlotId={f.restored?.slotId ?? ""}
          registerHeading={registerHeading}
          onBack={() => f.go("result")}
          onConfirm={f.confirmSlot}
        />
      )}
      {f.step === "confirmed" && confirmedSlot && (
        <ConfirmedStep slot={confirmedSlot} registerHeading={registerHeading} />
      )}
      <div className="mt-12 border-t border-cr-line-strong pt-6">
        <button type="button" onClick={f.clear} className={btn}>
          Clear my data
        </button>
        <p className="mt-2 text-sm text-cr-ink-muted">
          Removes everything this site saved in your browser, for both concepts.
        </p>
      </div>
    </div>
  );
}
