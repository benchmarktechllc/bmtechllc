import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "../analytics/track";
import type { RoiPreset } from "../content/types";
import { industryBySlug } from "../content/industries";
import {
  annualHoursBand, bounds, clamp, computeRoi, defaultRoiInputs, formatRoi, roiSummary,
  type Bound, type RoiInputs,
} from "../engines/roi";
import { mapperById } from "../engines/mapper";
import { setLatestRoi, takePendingRoiPreset } from "./store";
import { copyText } from "./util";

export type RoiField = keyof RoiInputs;
export const roiFields: RoiField[] = ["people", "hoursPerWeek", "automationShare"];
type Draft = Record<RoiField, string>;

const toDraft = (i: RoiInputs): Draft => ({
  people: String(i.people), hoursPerWeek: String(i.hoursPerWeek), automationShare: String(i.automationShare),
});
const valueOf = (text: string, b: Bound) => clamp(text.trim() === "" ? NaN : Number(text), b);
const presetToInputs = (p: RoiPreset): RoiInputs => ({ people: p.people, hoursPerWeek: p.hours, automationShare: p.share });

/** Preset by mapper pattern id or industry slug (used for ?preset=<id>). */
export function presetById(id: string | null | undefined): RoiPreset | null {
  if (!id) return null;
  return mapperById(id)?.roiPreset ?? industryBySlug(id)?.roiPreset ?? null;
}

export interface UseRoiOptions {
  initial?: Partial<RoiInputs>;
  /** Apply a preset from ?preset=<id> or the mapper hand-off on mount. Default true. */
  consumePreset?: boolean;
}

/**
 * ROI calculator state. Bind inputs to `draft[field]` / `setField`, call `normalize(field)` on blur,
 * render `display`. Results update on every change; there is no submit.
 * Events: roi_start (first change), roi_complete (2+ changes, or a preset), roi_copy.
 */
export function useRoi(options: UseRoiOptions = {}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft({ ...defaultRoiInputs, ...options.initial }));
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const started = useRef(false);
  const completed = useRef(false);
  const changes = useRef(0);

  const values: RoiInputs = useMemo(
    () => ({
      people: valueOf(draft.people, bounds.people),
      hoursPerWeek: valueOf(draft.hoursPerWeek, bounds.hoursPerWeek),
      automationShare: valueOf(draft.automationShare, bounds.automationShare),
    }),
    [draft],
  );
  const result = useMemo(() => computeRoi(values), [values]);
  const display = useMemo(() => formatRoi(result), [result]);
  const summary = useMemo(() => roiSummary(result), [result]);

  useEffect(() => {
    if (!started.current) return; // only share numbers the visitor actually worked on
    setLatestRoi({
      inputs: result.inputs, annualHours: result.annualHours,
      recoveredHours: result.recoveredHours,
      weeklyHoursBack: result.weeklyHoursBack, verdict: result.verdict,
    });
  }, [result]);

  const noteChange = useCallback((nextDraft: Draft) => {
    if (!started.current) { started.current = true; track("roi_start"); }
    changes.current += 1;
    if (changes.current >= 2 && !completed.current) {
      completed.current = true;
      const r = computeRoi({
        people: valueOf(nextDraft.people, bounds.people), hoursPerWeek: valueOf(nextDraft.hoursPerWeek, bounds.hoursPerWeek),
        automationShare: valueOf(nextDraft.automationShare, bounds.automationShare),
      });
      track("roi_complete", { verdict: r.verdict, annual_hours_band: annualHoursBand(r.annualHours) });
    }
  }, []);

  const setField = useCallback((field: RoiField, text: string) => {
    const next = { ...draft, [field]: text };
    setDraft(next);
    noteChange(next);
  }, [draft, noteChange]);

  /** Snap a typed value back inside its bounds (call on blur). */
  const normalize = useCallback((field: RoiField) => {
    setDraft((d) => ({ ...d, [field]: String(valueOf(d[field], bounds[field])) }));
  }, []);

  const applyPreset = useCallback((p: RoiPreset) => {
    const nextDraft = toDraft(presetToInputs(p));
    setDraft(nextDraft);
    if (!started.current) { started.current = true; track("roi_start"); }
    const r = computeRoi(presetToInputs(p));
    completed.current = true;
    track("roi_complete", { verdict: r.verdict, annual_hours_band: annualHoursBand(r.annualHours), preset: true });
  }, []);

  const reset = useCallback(() => {
    setDraft(toDraft(defaultRoiInputs));
    setCopyStatus("idle");
  }, []);

  const copySummary = useCallback(async () => {
    const ok = await copyText(summary);
    setCopyStatus(ok ? "copied" : "failed");
    if (ok) track("roi_copy");
    return ok;
  }, [summary]);

  useEffect(() => setCopyStatus("idle"), [summary]);

  const consume = options.consumePreset !== false;
  const appliedOnMount = useRef(false);
  useEffect(() => {
    if (!consume || appliedOnMount.current) return;
    appliedOnMount.current = true;
    const fromQuery = presetById(new URLSearchParams(window.location.search).get("preset"));
    const p = fromQuery ?? takePendingRoiPreset();
    if (p) applyPreset(p);
  }, [consume, applyPreset]);

  return {
    draft, values, result, display, summary, copyStatus, bounds, defaults: defaultRoiInputs,
    setField, normalize, applyPreset, reset, copySummary,
  };
}
