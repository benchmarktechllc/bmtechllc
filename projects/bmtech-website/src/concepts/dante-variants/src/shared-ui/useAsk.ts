import { useCallback, useMemo, useState } from "react";
import { ask, askChips, MAX_ASK_CHARS, type AskAnswer } from "../engines/ask";
import { useDemoEvents } from "./useDemoEvents";
import { scrollToAnchor } from "./util";

/**
 * Document Q&A demo. `submit()` or a chip shows the answer; after that, editing the question re-answers live.
 * demo_complete outcome: answered | abstained.
 */
export function useAsk() {
  const [input, setInputState] = useState("");
  const [shown, setShown] = useState(false);
  const [chipIndex, setChipIndex] = useState<number | null>(null);
  const events = useDemoEvents("ask");

  const answer: AskAnswer | null = useMemo(() => (shown && input.trim() ? ask(input) : null), [shown, input]);

  const setInput = useCallback((t: string) => {
    events.start(chipIndex === null ? "custom" : `chip-${chipIndex + 1}`);
    setInputState(t.slice(0, MAX_ASK_CHARS));
    setChipIndex(null);
  }, [events, chipIndex]);

  const run = useCallback((q: string, sample: string) => {
    if (!q.trim()) return false;
    events.start(sample);
    setShown(true);
    events.complete(ask(q).abstained ? "abstained" : "answered");
    return true;
  }, [events]);

  const submit = useCallback(() => run(input, chipIndex === null ? "custom" : `chip-${chipIndex + 1}`), [run, input, chipIndex]);

  const pickChip = useCallback((i: number) => {
    const q = askChips[i];
    if (!q) return;
    setInputState(q);
    setChipIndex(i);
    run(q, `chip-${i + 1}`);
  }, [run]);

  const reset = useCallback(() => { setInputState(""); setShown(false); setChipIndex(null); }, []);

  return { input, setInput, chips: askChips, pickChip, submit, answer, reset, openCitation: (anchor: string) => scrollToAnchor(anchor), maxChars: MAX_ASK_CHARS };
}
