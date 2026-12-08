"use client";

import type { FlowStep } from "../../../core/flow";
import { useRevenueFlow } from "../../../ui/flow/useRevenueFlow";
import { flowStores } from "./flowStores";

/** Single source for step names: progress list and live-region announcements. */
export const STEP_TITLES: Record<FlowStep, string> = {
  roi: "ROI",
  intake: "Intake",
  assessment: "Assessment",
  result: "Result",
  schedule: "Schedule",
  confirmed: "Confirmed",
};

export function useAssessFlow() {
  return useRevenueFlow(flowStores, STEP_TITLES);
}
