import { normalizePhone } from "../phone";
import type { ModelClient } from "./session";

/**
 * Demo-only fault injection (PROGRESS.md, decided 2026-12-11): calls from the
 * number in FAULT_MODEL_FAILURE_FROM get a model client whose every request
 * fails, so the first caller turn takes the real `model_error` fallback on the
 * deployed server. Off unless the variable is set; set before the demo, removed after.
 */
export class SimulatedModelFailure extends Error {
  override name = "SimulatedModelFailure";
}

/** A model client whose requests always fail, without calling the API. */
export const failingModelClient: ModelClient = {
  stream: () => ({
    on: () => undefined,
    finalMessage: () => Promise.reject(new SimulatedModelFailure("simulated model failure")),
  }),
};

/** True when the fault number is set and the caller ID is that number (US numbers, any format). */
export function isFaultCaller(
  callerNumber: string | null,
  faultNumber: string | undefined,
): boolean {
  if (!faultNumber || !callerNumber) return false;
  const caller = normalizePhone(callerNumber);
  return caller !== null && caller === normalizePhone(faultNumber);
}
