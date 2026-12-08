// In-memory state shared between hooks across route changes (no extra storage keys).
import type { RoiPreset } from "../content/types";
import type { RoiInputs } from "../engines/roi";

export interface LatestRoi {
  inputs: RoiInputs;
  annualHours: number;
  recoveredHours: { low: number; high: number };
  weeklyHoursBack: { low: number; high: number };
  verdict: string;
}

let latestRoi: LatestRoi | null = null;
let pendingPreset: RoiPreset | null = null;
let demoUsed = false;

export const setLatestRoi = (r: LatestRoi) => { latestRoi = r; };
export const getLatestRoi = () => latestRoi;
/** The mapper hands its preset to the calculator through here. */
export const setPendingRoiPreset = (p: RoiPreset | null) => { pendingPreset = p; };
export const takePendingRoiPreset = (): RoiPreset | null => { const p = pendingPreset; pendingPreset = null; return p; };
export const markDemoUsed = () => { demoUsed = true; };
export const wasDemoUsed = () => demoUsed;
