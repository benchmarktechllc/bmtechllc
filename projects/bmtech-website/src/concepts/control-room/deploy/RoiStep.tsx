"use client";

import { STEP_TITLES } from "./titles";
import { useState } from "react";
import {
  computeRoi,
  parseRoiField,
  validateRoiInputs,
  ROI_DEFAULTS,
  ROI_LIMITS,
  type RoiField,
  type RoiInputs,
} from "../../../core/roi";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import { btn } from "./ui";
import { formatCurrency, formatHours, formatMonths, formatPercent } from "../../../core/format";

const LABELS: Record<RoiField, string> = {
  people: "People",
  hoursPerWeek: "Hours per week",
  hourlyCost: "Hourly cost",
  automationShare: "Automation share (%)",
  implementationCost: "Implementation cost",
  monthlyRunCost: "Monthly run cost",
};
const FIELDS = Object.keys(LABELS) as RoiField[];

interface Props {
  roi: RoiInputs;
  setRoiField: (field: RoiField, value: number) => void;
  registerHeading: (node: HTMLHeadingElement | null) => void;
  onContinue: () => void;
}

const SHARE_MAX = ROI_LIMITS.automationShare;

export function RoiStep({ roi, setRoiField, registerHeading, onContinue }: Props) {
  // Raw text stays local so invalid text remains visible while typing; only valid values are stored.
  // Any reset of the stored values must remount this component (AssessFlow does, via resetKey).
  const [raw, setRaw] = useState<Partial<Record<RoiField, string>>>({});
  const [clampKept, setClampKept] = useState(false);
  const rawFor = (f: RoiField) => raw[f] ?? String(roi[f]);

  const parsed = { ...roi };
  for (const f of FIELDS) parsed[f] = parseRoiField(rawFor(f));
  const check = validateRoiInputs(parsed);
  const result = check.ok ? computeRoi(parsed) : null;
  const r = result?.ok ? result.value : null;
  // Derived from the raw share text alone, so other fields' validity does not matter.
  const shareNow = parseRoiField(rawFor("automationShare"));
  const clampNote = clampKept || (Number.isFinite(shareNow) && shareNow > SHARE_MAX);

  const onChange = (f: RoiField, text: string) => {
    setRaw((s) => ({ ...s, [f]: text }));
    if (f === "automationShare") setClampKept(false);
    const n = parseRoiField(text);
    if (Number.isFinite(n)) setRoiField(f, n);
  };

  const onBlur = (f: RoiField) => {
    if (f !== "automationShare") return;
    const n = parseRoiField(rawFor(f));
    if (Number.isFinite(n) && n > SHARE_MAX) {
      setRaw((s) => ({ ...s, [f]: String(SHARE_MAX) }));
      setClampKept(true);
    }
  };

  const tryContinue = () => {
    if (check.ok) return onContinue();
    const first = FIELDS.find((f) => !check.ok && check.error[f]);
    if (first) document.getElementById(`roi-in-${first}`)?.focus();
  };

  const inputClass =
    "mt-1 block min-h-11 w-full rounded-cr border border-cr-line-strong bg-cr-surface-raised px-3 text-cr-ink";

  return (
    <section data-testid="step-roi" aria-labelledby="h-roi" className="mt-8">
      <h2 id="h-roi" ref={registerHeading} tabIndex={-1} className="text-2xl font-semibold">
        {STEP_TITLES.roi}
      </h2>
      <p className="mt-2 max-w-prose text-cr-ink-muted">
        The starting values are illustrative defaults. Replace them with your own figures.
      </p>
      <div className="mt-6 grid max-w-3xl gap-5 sm:grid-cols-2">
        {FIELDS.map((f) => {
          const e = check.ok ? undefined : check.error[f];
          return (
            <div key={f}>
              <label htmlFor={`roi-in-${f}`} className="font-medium">
                {LABELS[f]}
              </label>
              <input
                id={`roi-in-${f}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={rawFor(f)}
                aria-invalid={e ? "true" : undefined}
                aria-describedby={e ? `roi-err-${f}` : undefined}
                onChange={(ev) => onChange(f, ev.target.value)}
                onBlur={() => onBlur(f)}
                className={inputClass}
              />
              <p className="font-cr-mono text-xs text-cr-ink-muted">
                Default: {ROI_DEFAULTS[f].toLocaleString("en-US")}
              </p>
              {e && (
                <p
                  id={`roi-err-${f}`}
                  data-testid={`error-${f}`}
                  className="mt-1 font-medium text-cr-ink"
                >
                  {e}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div role="status" className="max-w-prose">
        {clampNote && (
          <p data-testid="roi-clamped-note" className="mt-4 font-cr-mono text-sm">
            Automation share is capped at {SHARE_MAX}, so it was set to {SHARE_MAX}.
          </p>
        )}
        {!check.ok && (
          <p data-testid="roi-invalid-note" className="mt-4 font-medium">
            Fix the highlighted fields to see your estimate. Your last valid figures are kept.
          </p>
        )}
      </div>
      {r && (
        <div
          data-testid="roi-results"
          className="mt-8 max-w-3xl rounded-cr border border-cr-line-strong bg-cr-surface-raised p-5"
        >
          <div className="flex items-center gap-3">
            <h3 className="text-xl font-semibold">Your estimate</h3>
            <SimulatedBadge className="rounded-cr border border-cr-line-strong px-2 font-cr-mono text-xs" />
          </div>
          <p data-testid="roi-formula" className="mt-3 font-cr-mono text-sm text-cr-ink-muted">
            Hours saved = people x hours per week x 52 x (automation share / 100). Savings = hours
            saved x hourly cost. Run cost = monthly run cost x 12. Net benefit = savings - run cost.
            Payback = implementation cost / (net benefit / 12). First-year ROI = (net benefit -
            implementation cost) / implementation cost x 100.
          </p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <Item
              label="Annual hours saved"
              id="annualHoursSaved"
              value={formatHours(r.annualHoursSaved)}
            />
            <Item
              label="Annual savings"
              id="annualSavings"
              value={formatCurrency(r.annualSavings)}
            />
            <Item
              label="Annual run cost"
              id="annualRunCost"
              value={formatCurrency(r.annualRunCost)}
            />
            <Item
              label="Net annual benefit"
              id="netAnnualBenefit"
              value={formatCurrency(r.netAnnualBenefit)}
            />
            <Item
              label="Payback (months)"
              id="paybackMonths"
              value={formatMonths(r.paybackMonths)}
            />
            <Item
              label="First-year ROI"
              id="firstYearRoi"
              value={
                r.firstYearRoiPct === null
                  ? "Not defined (no implementation cost)"
                  : formatPercent(r.firstYearRoiPct)
              }
            />
          </dl>
        </div>
      )}
      <div className="mt-8">
        <button type="button" onClick={tryContinue} className={btn}>
          Continue to intake
        </button>
      </div>
    </section>
  );
}

function Item({ label, id, value }: { label: string; id: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-cr-ink-muted">{label}</dt>
      <dd data-testid={`roi-${id}`} className="font-cr-mono text-xl">
        {value}
      </dd>
    </div>
  );
}
