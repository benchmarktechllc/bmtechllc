import type { Industry, RoiPreset } from "../../content";

/** Adapter: shared industries.ts still holds an older construction preset; the contract locks 4 people, 12 h, 50%. */
const OVERRIDE: Record<string, RoiPreset> = { construction: { people: 4, hours: 12, share: 50 } };
export const roiPresetFor = (ind: Industry): RoiPreset => OVERRIDE[ind.slug] ?? ind.roiPreset;
