"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  agents,
  assessmentQuestions,
  businessFunctions,
  dimensionRecommendations,
  industries,
} from "../../../../content";
import { DIMENSIONS, scoreAssessment } from "../../../../core/assessment";
import {
  GOALS,
  TEAM_SIZES,
  FLOW_STEPS,
  resolveStep,
  restoreSlot,
  validateIntake,
  type FlowStep,
  type Goal,
  type TeamSize,
} from "../../../../core/flow";
import { createFlowStores } from "../../../../core/flow/stores";
import { computeRoi, parseRoiField, validateRoiInputs, type RoiField } from "../../../../core/roi";
import { generateSlots, selectSlot } from "../../../../core/scheduler";
import { clearAll, type Store } from "../../../../core/store";
import { SimulatedBadge } from "../../../../ui/SimulatedBadge";

const stores = createFlowStores("blueprint", "harness-");

function useStatus(s: Store<unknown>) {
  return useSyncExternalStore(s.subscribe, s.status, s.getServerStatus);
}

const STEP_TITLES: Record<FlowStep, string> = {
  roi: "ROI calculator",
  intake: "Intake",
  assessment: "Assessment",
  result: "Result",
  schedule: "Book a call",
  confirmed: "Booking confirmed",
};

function useStore<T>(s: Store<T>): T {
  return useSyncExternalStore(s.subscribe, s.get, s.getServerSnapshot);
}

const ROI_LABELS: Record<RoiField, string> = {
  people: "People",
  hoursPerWeek: "Hours per week",
  hourlyCost: "Hourly cost",
  automationShare: "Automation share (%)",
  implementationCost: "Implementation cost",
  monthlyRunCost: "Monthly run cost",
};
const ROI_FIELDS = Object.keys(ROI_LABELS) as RoiField[];
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function FlowHarness() {
  const storedStep = useStore(stores.step);
  const roi = useStore(stores.roi);
  const intake = useStore(stores.intake);
  const answers = useStore(stores.answers);
  const chosen = useStore(stores.slot);
  // Any of the five stores may fall back to memory, so the notice covers all of them.
  const statuses = [
    useStatus(stores.step),
    useStatus(stores.roi),
    useStatus(stores.intake),
    useStatus(stores.answers),
    useStatus(stores.slot),
  ];
  const showNotice = statuses.some((st) => st.showNotice);
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [live, setLive] = useState("");
  // Raw text per ROI field, so invalid text stays visible while typing. Falls back to stored numbers.
  const [raw, setRaw] = useState<Partial<Record<RoiField, string>>>({});
  const [intakeError, setIntakeError] = useState<string[] | null>(null);
  const [assessmentError, setAssessmentError] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  // Generated at render time on the client only, so an injected clock is honoured.
  const slots = useMemo(() => (hydrated ? generateSlots() : []), [hydrated]);
  const restored = restoreSlot(slots, chosen);
  const selected = pending ?? restored?.slotId ?? null;

  const rawFor = (f: RoiField) => raw[f] ?? String(roi[f]);
  const parsed = { ...roi };
  for (const f of ROI_FIELDS) parsed[f] = parseRoiField(rawFor(f));
  const roiCheck = validateRoiInputs(parsed);
  const roiResult = roiCheck.ok ? computeRoi(parsed) : null;

  const onClear = () => {
    clearAll();
    setRaw({});
    setIntakeError(null);
    setAssessmentError(false);
    setPending(null);
    setLive("Your data has been cleared.");
  };

  const scored = scoreAssessment(assessmentQuestions, answers, agents);

  // Guard the stored step against the data it needs, so no step is a dead end.
  const step = resolveStep(storedStep, {
    intakeComplete: validateIntake(intake).ok,
    assessmentComplete: scored.ok,
    slotValid: restored !== null,
  });

  // On a step change (not on first load) move focus to the new step's heading.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevStep = useRef<FlowStep | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (prevStep.current !== null && prevStep.current !== step) headingRef.current?.focus();
    prevStep.current = step;
  }, [hydrated, step]);

  const go = (next: FlowStep) => {
    stores.step.set(next);
    setLive(`Step ${FLOW_STEPS.indexOf(next) + 1} of ${FLOW_STEPS.length}: ${STEP_TITLES[next]}`);
  };

  return (
    <div data-harness="bmtech-flow-harness">
      <h1>Core flow harness (dev only)</h1>
      <p>Unstyled test surface for the revenue path. Not part of the production site.</p>
      {showNotice && (
        <div role="alert">
          <p>Your browser is not saving data, so progress will be lost on reload.</p>
          <button
            type="button"
            onClick={() => Object.values(stores).forEach((st) => st.dismissNotice())}
          >
            Dismiss
          </button>
        </div>
      )}
      <div data-testid="live-region" role="status" aria-live="polite">
        {live}
      </div>
      <button type="button" onClick={onClear}>
        Clear my data
      </button>

      {step === "roi" && (
        <section data-testid="step-roi" aria-labelledby="h-roi">
          <h2 id="h-roi" ref={headingRef} tabIndex={-1}>
            ROI calculator
          </h2>
          {ROI_FIELDS.map((f) => {
            const e = roiCheck.ok ? undefined : roiCheck.error[f];
            return (
              <div key={f}>
                <label htmlFor={`roi-in-${f}`}>{ROI_LABELS[f]}</label>
                <input
                  id={`roi-in-${f}`}
                  type="text"
                  inputMode="decimal"
                  value={rawFor(f)}
                  aria-invalid={e ? "true" : undefined}
                  aria-describedby={e ? `err-${f}` : undefined}
                  onChange={(ev) => {
                    const text = ev.target.value;
                    setRaw((r) => ({ ...r, [f]: text }));
                    const n = parseRoiField(text);
                    if (Number.isFinite(n)) stores.roi.set({ ...stores.roi.get(), [f]: n });
                  }}
                />
                {e && (
                  <span id={`err-${f}`} data-testid={`error-${f}`}>
                    {e}
                  </span>
                )}
              </div>
            );
          })}
          {roiResult?.ok && (
            <div data-testid="roi-results">
              <SimulatedBadge />
              <p data-testid="roi-formula">
                Annual hours saved = people × hours per week × 52 × (automation share ÷ 100); annual
                savings = hours saved × hourly cost; net = savings − 12 × monthly run cost.
              </p>
              <ul>
                <li>
                  Annual hours saved:{" "}
                  <span data-testid="roi-annualHoursSaved">
                    {fmt(roiResult.value.annualHoursSaved)}
                  </span>
                </li>
                <li>
                  Annual savings:{" "}
                  <span data-testid="roi-annualSavings">{fmt(roiResult.value.annualSavings)}</span>
                </li>
                <li>
                  Annual run cost:{" "}
                  <span data-testid="roi-annualRunCost">{fmt(roiResult.value.annualRunCost)}</span>
                </li>
                <li>
                  Net annual benefit:{" "}
                  <span data-testid="roi-netAnnualBenefit">
                    {fmt(roiResult.value.netAnnualBenefit)}
                  </span>
                </li>
                <li>
                  Payback (months):{" "}
                  {roiResult.value.paybackMonths === null
                    ? "no payback"
                    : roiResult.value.paybackMonths.toFixed(1)}
                </li>
                <li>
                  First-year ROI:{" "}
                  {roiResult.value.firstYearRoiPct === null
                    ? "n/a"
                    : `${roiResult.value.firstYearRoiPct.toFixed(0)}%`}
                </li>
              </ul>
            </div>
          )}
          <button
            type="button"
            disabled={!roiCheck.ok}
            onClick={() => {
              if (roiCheck.ok) {
                stores.roi.set(roiCheck.value);
                setRaw({});
                go("intake");
              }
            }}
          >
            Continue to intake
          </button>
        </section>
      )}

      {step === "intake" && (
        <section data-testid="step-intake" aria-labelledby="h-intake">
          <h2 id="h-intake" ref={headingRef} tabIndex={-1}>
            Intake
          </h2>
          <label htmlFor="in-industry">Industry</label>
          <select
            id="in-industry"
            value={intake.industryId ?? ""}
            onChange={(e) => stores.intake.set({ ...intake, industryId: e.target.value || null })}
          >
            <option value=""></option>
            {industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
          <label htmlFor="in-function">Function</label>
          <select
            id="in-function"
            value={intake.functionId ?? ""}
            onChange={(e) => stores.intake.set({ ...intake, functionId: e.target.value || null })}
          >
            <option value=""></option>
            {businessFunctions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <label htmlFor="in-team">Team size</label>
          <select
            id="in-team"
            value={intake.teamSize ?? ""}
            onChange={(e) =>
              stores.intake.set({
                ...intake,
                teamSize: (e.target.value || null) as TeamSize | null,
              })
            }
          >
            <option value=""></option>
            {TEAM_SIZES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label htmlFor="in-goal">Goal</label>
          <select
            id="in-goal"
            value={intake.goal ?? ""}
            onChange={(e) =>
              stores.intake.set({ ...intake, goal: (e.target.value || null) as Goal | null })
            }
          >
            <option value=""></option>
            {GOALS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          {intakeError && (
            <p data-testid="intake-error" role="alert">
              Missing: {intakeError.join(", ")}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              const r = validateIntake(intake);
              if (r.ok) {
                setIntakeError(null);
                go("assessment");
              } else setIntakeError(r.error.missing);
            }}
          >
            Continue to assessment
          </button>
        </section>
      )}

      {step === "assessment" && (
        <section data-testid="step-assessment" aria-labelledby="h-assess">
          <h2 id="h-assess" ref={headingRef} tabIndex={-1}>
            Assessment
          </h2>
          {assessmentQuestions.map((q) => (
            <fieldset key={q.id} data-testid={`q-${q.id}`}>
              <legend>{q.prompt}</legend>
              {q.options.map((opt, i) => (
                <label key={i}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === i}
                    onChange={() => stores.answers.set({ ...answers, [q.id]: i })}
                  />{" "}
                  {opt}
                </label>
              ))}
            </fieldset>
          ))}
          {assessmentError && (
            <p data-testid="assessment-error" role="alert">
              Answer every question to see your result.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (scored.ok) {
                setAssessmentError(false);
                go("result");
              } else setAssessmentError(true);
            }}
          >
            See my result
          </button>
        </section>
      )}

      {step === "result" && (
        <section data-testid="step-result" aria-labelledby="h-result">
          <h2 id="h-result" ref={headingRef} tabIndex={-1}>
            Result
          </h2>
          <SimulatedBadge />
          {scored.ok ? (
            <>
              <p>
                Score: <span data-testid="result-score">{scored.value.score}</span> (band:{" "}
                <span data-testid="result-band">{scored.value.band}</span>)
              </p>
              <ul>
                {DIMENSIONS.map((d) => {
                  const ds = scored.value.dimensions.find((x) => x.id === d);
                  return (
                    <li key={d} data-testid={`dimension-${d}`}>
                      {d}: {ds?.score}/{ds?.max}
                    </li>
                  );
                })}
              </ul>
              {scored.value.lowest.map((d) => (
                <p key={d} data-testid={`recommendation-${d}`}>
                  {dimensionRecommendations[d]}
                </p>
              ))}
              <ul>
                {scored.value.suggestedAgentIds.map((id) => (
                  <li key={id} data-testid={`suggested-agent-${id}`}>
                    {agents.find((a) => a.id === id)?.name ?? id}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Some answers are missing. Go back to the assessment.</p>
          )}
          <button type="button" onClick={() => go("schedule")}>
            Book a call
          </button>
        </section>
      )}

      {step === "schedule" && (
        <section data-testid="step-schedule" aria-labelledby="h-schedule">
          <h2 id="h-schedule" ref={headingRef} tabIndex={-1}>
            Book a call
          </h2>
          <SimulatedBadge />
          <p>Times are local time, simulated.</p>
          {slots.length === 0 && <p>Loading slots</p>}
          <ul>
            {slots.map((s) => {
              const picked = selected === s.id;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    data-testid={`slot-${s.id}`}
                    disabled={!s.available}
                    aria-pressed={picked}
                    onClick={() => setPending(s.id)}
                  >
                    {s.date} {s.time}
                    {s.available ? "" : " (unavailable)"}
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            disabled={selected === null}
            onClick={() => {
              if (selected === null) return;
              const r = selectSlot(slots, selected);
              if (r.ok) {
                stores.slot.set({ slotId: r.value.slot.id, referenceCode: r.value.referenceCode });
                setPending(null);
                go("confirmed");
              }
            }}
          >
            Confirm booking
          </button>
        </section>
      )}

      {step === "confirmed" && (
        <section data-testid="step-confirmed" aria-labelledby="h-confirmed">
          <h2 id="h-confirmed" ref={headingRef} tabIndex={-1}>
            Booking confirmed
          </h2>
          <SimulatedBadge />
          {restored && (
            <>
              <p>
                Reference: <span data-testid="reference-code">{restored.referenceCode}</span>
              </p>
              <p data-testid="confirmed-slot">
                {restored.slotId.replace("T", " at ")} (local time, simulated)
              </p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
