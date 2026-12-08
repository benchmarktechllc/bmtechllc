import { useCallback, useMemo, useState } from "react";
import { mapperById, mapperPatterns } from "../engines/mapper";
import { setPendingRoiPreset } from "./store";
import { useDemoEvents } from "./useDemoEvents";

/**
 * Workflow mapper. Nothing is selected until the visitor picks a pattern (pass `initial` to preselect).
 * `handOffToRoi()` stores the pattern's ROI preset for the calculator (useRoi applies it on mount, or via ?preset=<id>).
 */
export function useMapper(initial: string | null = null) {
  const [patternId, setPatternId] = useState<string | null>(initial);
  const events = useDemoEvents("mapper");
  const pattern = useMemo(() => (patternId ? mapperById(patternId) ?? null : null), [patternId]);

  const select = useCallback((id: string) => {
    if (!mapperById(id)) return;
    events.start(id);
    setPatternId(id);
    events.complete("mapped");
  }, [events]);

  const handOffToRoi = useCallback(() => {
    if (!pattern) return null;
    setPendingRoiPreset(pattern.roiPreset);
    return pattern.id;
  }, [pattern]);

  return { patterns: mapperPatterns, patternId, pattern, steps: pattern?.steps ?? [], preset: pattern?.roiPreset ?? null, select, handOffToRoi };
}
