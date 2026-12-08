"use client";

import { STEP_TITLES } from "./titles";
import { useState } from "react";
import { businessFunctions, industries } from "../../../content";
import {
  GOALS,
  TEAM_SIZES,
  validateIntake,
  type IntakeAnswers,
  type IntakeField,
} from "../../../core/flow";
import { btn, btnPrimary, h2Class } from "./ui";

interface Props {
  intake: IntakeAnswers;
  setIntake: (next: IntakeAnswers) => void;
  registerHeading: (node: HTMLHeadingElement | null) => void;
  onBack: () => void;
  onContinue: () => void;
}

const LABELS: Record<IntakeField, string> = {
  industryId: "Industry",
  functionId: "Function",
  teamSize: "Team size",
  goal: "Goal",
};
const FIELDS = Object.keys(LABELS) as IntakeField[];
const idFor = (f: IntakeField) => `intake-in-${f}`;

export function IntakeStep({ intake, setIntake, registerHeading, onBack, onContinue }: Props) {
  const [submitted, setSubmitted] = useState(false);
  // After the first submit attempt the list is live: fixed fields drop out at once.
  const check = validateIntake(intake);
  const missing: IntakeField[] = submitted && !check.ok ? check.error.missing : [];

  const options: Record<IntakeField, { value: string; label: string }[]> = {
    industryId: industries.map((i) => ({ value: i.id, label: i.name })),
    functionId: businessFunctions.map((f) => ({ value: f.id, label: f.name })),
    teamSize: TEAM_SIZES.map((t) => ({ value: t, label: t })),
    goal: GOALS.map((g) => ({ value: g, label: g })),
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = validateIntake(intake);
    if (r.ok) return onContinue();
    setSubmitted(true);
    const first = r.error.missing[0];
    if (first) document.getElementById(idFor(first))?.focus();
  };

  return (
    <section data-testid="step-intake" aria-labelledby="h-intake" className="mt-8">
      <h2 id="h-intake" ref={registerHeading} tabIndex={-1} className={h2Class}>
        {STEP_TITLES.intake}
      </h2>
      <p className="mt-2 max-w-prose text-cr-ink-muted">
        Four quick choices so the result fits your context. They stay on this device.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 max-w-3xl">
        {missing.length > 0 && (
          <p
            role="alert"
            data-testid="intake-error"
            id="intake-error"
            className="mb-5 rounded-cr border border-cr-line-strong bg-cr-surface-raised p-3 font-medium"
          >
            Please choose: {missing.map((m) => LABELS[m]).join(", ")}.
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f}>
              <label htmlFor={idFor(f)} className="font-medium">
                {LABELS[f]}
              </label>
              <select
                id={idFor(f)}
                value={intake[f] ?? ""}
                aria-invalid={missing.includes(f) ? "true" : undefined}
                aria-describedby={missing.includes(f) ? "intake-error" : undefined}
                onChange={(e) => setIntake({ ...intake, [f]: e.target.value || null })}
                className="mt-1 block min-h-11 w-full rounded-cr border border-cr-line-strong bg-cr-surface-raised px-3 text-cr-ink"
              >
                <option value="">Choose...</option>
                {options[f].map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className={btn}>
            Back to ROI
          </button>
          <button type="submit" className={btnPrimary}>
            Continue to assessment
          </button>
        </div>
      </form>
    </section>
  );
}
