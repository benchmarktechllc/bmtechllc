import { useCallback, useRef, useState } from "react";
import { track } from "../analytics/track";
import { getUtm } from "../analytics/session";
import { getVariant } from "../analytics/variant";
import { safeGet, safeSet } from "../analytics/env";
import { industryBySlug } from "../content/industries";
import {
  INITIAL_INTAKE, STEP_FIELDS, firstErrorField, firstName, validateField, validateStep,
  type IntakeData, type IntakeErrors, type IntakeField, type LeadPayload,
} from "../engines/intake";
import { bandLabels, type Band } from "../engines/assessment";
import { readStoredAssessment } from "./useAssessment";
import { getLatestRoi, wasDemoUsed } from "./store";

export const LEADS_KEY = "bmt_leads";
export type IntakeSource = "direct" | "assessment" | "roi" | "demo";
export const SEND_ERROR = "We couldn't send that just now. Please try again in a moment.";
/** Required steps before the lead is saved: 1 need + industry, 2 name + email (company optional). Timeline, team size and heard-from are optional after the save. */
export const TOTAL_STEPS = 2;

function storeLead(p: LeadPayload): void {
  let all: LeadPayload[] = [];
  try { const v = JSON.parse(safeGet("local", LEADS_KEY) ?? "[]"); if (Array.isArray(v)) all = v; } catch { /* ignore */ }
  all.push(p);
  safeSet("local", LEADS_KEY, JSON.stringify(all));
}

function updateLead(id: string, patch: Partial<LeadPayload["answers"]>): void {
  let all: LeadPayload[] = [];
  try { const v = JSON.parse(safeGet("local", LEADS_KEY) ?? "[]"); if (Array.isArray(v)) all = v; } catch { /* ignore */ }
  const i = all.findIndex((l) => l.id === id);
  if (i < 0) return;
  all[i] = { ...all[i], answers: { ...all[i].answers, ...patch }, detailsAt: Date.now() };
  safeSet("local", LEADS_KEY, JSON.stringify(all));
}

function newLeadId(): string {
  return "lead_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sourceFromUrl(): IntakeSource | null {
  const f = new URLSearchParams(window.location.search).get("from");
  return f === "assessment" || f === "roi" || f === "demo" ? f : null;
}

export interface UseIntakeOptions {
  /** Defaults to ?from=assessment|roi|demo, else roi or demo if the visitor used them this visit, else direct. */
  source?: IntakeSource;
  /** Default false: Company is optional in every variant (the lead is saved at name + email). */
  companyRequired?: boolean;
}

/**
 * Two-step intake. Step 1 need + industry, step 2 name + email (+ optional company). Submitting step 2 SAVES the lead and
 * returns `done`; the view then shows the scheduler embed and an optional "help us prepare" form (`saveDetails`).
 * Validation on blur and on submit; `focusField` + `focusNonce` tell the view which field to focus.
 * With source "assessment" and a stored assessment, the form opens at step 2 with the need prefilled.
 * Events: intake_start (step 1 text first typed), intake_step, intake_submit (at the save), intake_details (optional extras saved).
 */
export function useIntake(options: UseIntakeOptions = {}) {
  const assessment = readStoredAssessment();
  const source: IntakeSource = options.source ?? sourceFromUrl() ?? (getLatestRoi() ? "roi" : wasDemoUsed() ? "demo" : "direct");
  const vopts = { companyRequired: options.companyRequired ?? false };
  const attached = source === "assessment" && assessment !== null;

  const [data, setData] = useState<IntakeData>(() => {
    const industry = assessment?.industry ?? "";
    if (attached && assessment) {
      const band = bandLabels[assessment.band as Band] ?? assessment.band;
      const ind = industryBySlug(industry)?.name.toLowerCase() ?? "our business";
      return { ...INITIAL_INTAKE, industry, text: `Fit assessment: ${band}, score ${assessment.score}. We want to look at a process in ${ind}.` };
    }
    return { ...INITIAL_INTAKE, industry };
  });
  const [step, setStep] = useState<1 | 2>(attached ? 2 : 1);
  const [errors, setErrors] = useState<IntakeErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [leadId, setLeadId] = useState<string | null>(null);
  const [detailsSaved, setDetailsSaved] = useState(false);
  const [focus, setFocus] = useState<{ field: IntakeField | null; nonce: number }>({ field: null, nonce: 0 });
  const started = useRef(false);

  const setField = useCallback((field: IntakeField, value: string) => {
    setData((d) => ({ ...d, [field]: value }));
    if (field === "text" && !started.current && value.trim()) {
      started.current = true;
      track("intake_start", { source });
    }
    setErrors((e) => {
      if (!e[field]) return e;
      const next = { ...e };
      delete next[field];
      return next;
    });
  }, [source]);

  /** Validate one field (call on blur). */
  const blur = useCallback((field: IntakeField) => {
    const msg = validateField(field, data, vopts);
    setErrors((e) => {
      const next = { ...e };
      if (msg) next[field] = msg; else delete next[field];
      return next;
    });
  }, [data]);

  const failStep = (s: 1 | 2, errs: IntakeErrors) => {
    setErrors((e) => ({ ...e, ...errs }));
    const f = firstErrorField(s, errs);
    setFocus((p) => ({ field: f, nonce: p.nonce + 1 }));
  };

  const next = useCallback((): boolean => {
    if (step === 2) return false;
    const errs = validateStep(step, data, vopts);
    if (Object.keys(errs).length) { failStep(step, errs); return false; }
    setStep(2);
    track("intake_step", { step: 2 });
    return true;
  }, [step, data]);

  const back = useCallback(() => {
    setStep((s) => (s > 1 ? 1 : s));
  }, []);

  /** Validates steps 1 and 2, then saves the lead (stored locally, and POSTed when VITE_LEAD_ENDPOINT is set). Call it from step 2. */
  const submit = useCallback(async (): Promise<boolean> => {
    for (const s of [1, 2] as const) {
      const errs = validateStep(s, data, vopts);
      if (Object.keys(errs).length) { setStep(s); failStep(s, errs); return false; }
    }
    setStatus("sending");
    const roi = getLatestRoi();
    const id = newLeadId();
    const payload: LeadPayload = {
      id,
      variant: getVariant(),
      answers: {
        need: data.text.trim(), industry: data.industry, name: data.name.trim(), email: data.email.trim(), company: data.company.trim(),
        timeline: data.timeline, teamSize: data.teamSize, heardFrom: data.heardFrom.trim(),
      },
      utm: getUtm(),
      savedAt: Date.now(),
    };
    if (assessment) payload.assessment = { answers: assessment.answers, score: assessment.score, band: assessment.band, recommended: assessment.recommended };
    if (roi) payload.roi = roi;
    const endpoint = (import.meta.env.VITE_LEAD_ENDPOINT ?? "").trim();
    if (endpoint) {
      try {
        const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(String(res.status));
      } catch {
        storeLead(payload); // never lose the lead
        setStatus("error");
        return false;
      }
    } else {
      storeLead(payload);
    }
    setLeadId(id);
    track("intake_submit", { has_assessment: !!payload.assessment, has_roi: !!payload.roi });
    setStatus("done");
    return true;
  }, [data, assessment, source]);

  /** Optional extras after the save (timeline, team size, heard-from): updates the SAME stored lead. Nothing is sent to an endpoint (see docs on making leads real). */
  const saveDetails = useCallback((): boolean => {
    if (!leadId) return false;
    updateLead(leadId, { timeline: data.timeline, teamSize: data.teamSize, heardFrom: data.heardFrom.trim() });
    setDetailsSaved(true);
    track("intake_details", { has_timeline: !!data.timeline, has_team_size: !!data.teamSize, has_heard_from: !!data.heardFrom.trim() });
    return true;
  }, [leadId, data.timeline, data.teamSize, data.heardFrom]);

  return {
    step, data, errors, source, status, done: status === "done", sending: status === "sending",
    totalSteps: TOTAL_STEPS, leadId, detailsSaved, errorMessage: status === "error" ? SEND_ERROR : null,
    focusField: focus.field, focusNonce: focus.nonce, firstName: firstName(data.name), stepFields: STEP_FIELDS,
    hasAssessment: attached || assessment !== null, setField, blur, next, back, submit, saveDetails,
  };
}
