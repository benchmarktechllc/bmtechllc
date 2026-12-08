import { crockford, fnv1a32 } from "../../../core/hash";
import type { CaseStudy } from "../../../core/content/schema";

export type MissionPhase = "BRIEF" | "APPROACH" | "OUTCOME";
export interface MissionLogEntry {
  phase: MissionPhase;
  text: string;
}

/** Stable display code for a case study, e.g. MSN-3F9K2Q (FNV-1a hash of the id, Crockford base32). */
export function missionCode(id: string): string {
  return `MSN-${crockford(fnv1a32(id))}`;
}

/** The study text as three log entries, in reading order. Pure; does not mutate the study. */
export function missionLog(study: CaseStudy): MissionLogEntry[] {
  return [
    { phase: "BRIEF", text: study.challenge },
    { phase: "APPROACH", text: study.approach },
    { phase: "OUTCOME", text: study.outcome },
  ];
}
