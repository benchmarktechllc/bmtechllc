import { useCallback, useMemo, useState } from "react";
import { extract, extractSamples, type ExtractResult } from "../engines/extract";
import { useDemoEvents } from "./useDemoEvents";

/**
 * Document extraction demo. `run()` (or picking a sample) shows the fields; after that, editing the text re-extracts live.
 * demo_complete outcome: matched | exception.
 */
export function useExtract() {
  const [text, setTextState] = useState("");
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const events = useDemoEvents("extract");

  const result: ExtractResult | null = useMemo(() => (shown && text.trim() ? extract(text) : null), [shown, text]);

  const setText = useCallback((t: string) => {
    events.start(sampleId ?? "custom");
    setTextState(t);
    setSampleId(null);
  }, [events, sampleId]);

  const run = useCallback((override?: { text: string; sampleId: string | null }) => {
    const t = override?.text ?? text;
    if (!t.trim()) return false;
    events.start(override?.sampleId ?? sampleId ?? "custom");
    setShown(true);
    events.complete(extract(t).outcome);
    return true;
  }, [events, text, sampleId]);

  const pickSample = useCallback((index: number) => {
    const s = extractSamples[index];
    if (!s) return;
    setTextState(s.text);
    setSampleId(s.id);
    run({ text: s.text, sampleId: s.id });
  }, [run]);

  const reset = useCallback(() => { setTextState(""); setSampleId(null); setShown(false); }, []);

  return { text, setText, samples: extractSamples, sampleId, pickSample, run, result, reset };
}
