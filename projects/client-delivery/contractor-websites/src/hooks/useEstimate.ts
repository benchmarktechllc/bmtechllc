"use client";

import { useEffect, useState } from "react";
import type { EstimateInput, EstimateResponse } from "@/lib/types";

export type EstimateState =
  | { kind: "idle"; result?: undefined; retry: () => void }
  | { kind: "loading"; result?: EstimateResponse; retry: () => void }
  | { kind: "error"; result?: undefined; retry: () => void }
  | { kind: "ready"; result: EstimateResponse; retry: () => void };

interface Settled {
  key: string;
  attempt: number;
  result?: EstimateResponse;
}

/**
 * Asks the simulated estimate endpoint for the range for `input`. A null input is
 * idle and sends nothing. The latest input always wins: earlier requests are
 * aborted and a late response for an old input is ignored. While loading, the
 * previous result stays available so the figures do not flicker.
 */
export function useEstimate(input: EstimateInput | null): EstimateState {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = input === null ? null : JSON.stringify(input);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    async function run(currentKey: string) {
      try {
        const res = await fetch("/api/sim/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: currentKey,
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`estimate ${res.status}`);
        const data = (await res.json()) as EstimateResponse;
        if (!controller.signal.aborted) {
          setSettled({ key: currentKey, attempt, result: data });
        }
      } catch {
        if (!controller.signal.aborted) {
          setSettled({ key: currentKey, attempt });
        }
      }
    }
    void run(key);
    return () => controller.abort();
  }, [key, attempt]);

  const retry = () => setAttempt((n) => n + 1);
  if (key === null) return { kind: "idle", retry };
  const current =
    settled && settled.key === key && settled.attempt === attempt
      ? settled
      : null;
  if (current?.result) {
    return { kind: "ready", result: current.result, retry };
  }
  if (current) return { kind: "error", retry };
  return { kind: "loading", result: settled?.result, retry };
}
