"use client";

import { useRevenueFlow } from "../../../ui/flow/useRevenueFlow";
import { flowStores } from "./flowStores";
import { STEP_TITLES } from "./titles";

export function useDeployFlow() {
  return useRevenueFlow(flowStores, STEP_TITLES);
}
