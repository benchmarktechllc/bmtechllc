import { useCallback, useRef } from "react";
import { track } from "../analytics/track";
import { markDemoUsed } from "./store";

export type DemoOutcome = "answered" | "abstained" | "classified" | "matched" | "exception" | "mapped";

/** demo_start once per mount (first interaction), demo_complete on each result shown. */
export function useDemoEvents(demoId: "ask" | "triage" | "extract" | "mapper") {
  const started = useRef(false);
  const start = useCallback((sampleId: string = "custom") => {
    markDemoUsed();
    if (started.current) return;
    started.current = true;
    track("demo_start", { demo_id: demoId, sample_id: sampleId });
  }, [demoId]);
  const complete = useCallback((outcome: DemoOutcome) => {
    track("demo_complete", { demo_id: demoId, outcome });
  }, [demoId]);
  return { start, complete };
}
