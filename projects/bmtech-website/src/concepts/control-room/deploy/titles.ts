import type { FlowStep } from "../../../core/flow";

/** Single source for step names: progress list and live-region announcements. */
export const STEP_TITLES: Record<FlowStep, string> = {
  roi: "Impact",
  intake: "Brief",
  assessment: "Readiness scan",
  result: "Readiness report",
  schedule: "Deployment window",
  confirmed: "Deployment queued",
};
