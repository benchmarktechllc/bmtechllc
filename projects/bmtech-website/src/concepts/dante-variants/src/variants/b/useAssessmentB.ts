// Local adapter: same behaviour and storage as the shared useAssessment, but assessment_complete carries the
// band label ("Ready to build") as the locked spec B-ST3 expects, instead of the slug.
import { useCallback, useMemo, useState } from "react";
import { track } from "../../analytics/track";
import { safeGet, safeSet, safeRemove } from "../../analytics/env";
import { QIDS, SESSION_KEY, questions, scoreAssessment, type Answers, type QId } from "../../engines/assessment";

interface Stored { answers: Answers; /** 0..7 = question, 8 = result */ step: number; started: boolean }
const EMPTY: Stored = { answers: {}, step: 0, started: false };

function load(): Stored {
  const raw = safeGet("session", SESSION_KEY);
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Stored;
    if (v && typeof v === "object" && v.answers && Number.isInteger(v.step)) return { ...EMPTY, ...v };
  } catch { /* ignore */ }
  return EMPTY;
}

export function useAssessmentB() {
  const [state, setState] = useState<Stored>(load);
  const save = (s: Stored) => { setState(s); safeSet("session", SESSION_KEY, JSON.stringify(s)); };

  const question = state.step < QIDS.length ? questions[state.step] : null;
  const isResult = state.step >= QIDS.length;
  const result = useMemo(() => scoreAssessment(state.answers), [state.answers]);
  const canNext = !!question && state.answers[question.id] !== undefined;

  const select = useCallback((qid: QId, optionNumber: number) => {
    let started = state.started;
    if (qid === "q1" && !started) { started = true; track("assessment_start"); }
    save({ ...state, started, answers: { ...state.answers, [qid]: optionNumber } });
  }, [state]);

  const next = useCallback(() => {
    if (!canNext) return false;
    const step = state.step + 1;
    save({ ...state, step });
    track("assessment_step", { step: step + 1 });
    if (step >= QIDS.length) {
      const r = scoreAssessment(state.answers);
      track("assessment_complete", { score: r.score, band: r.bandLabel, recommended: r.recommended ?? "none" });
    }
    return true;
  }, [state, canNext]);

  const back = useCallback(() => {
    if (state.step > 0) save({ ...state, step: state.step - 1 });
  }, [state]);

  const restart = useCallback(() => {
    safeRemove("session", SESSION_KEY);
    setState(EMPTY);
  }, []);

  return {
    questions, question, stepIndex: state.step, stepNumber: Math.min(state.step + 1, QIDS.length), totalSteps: QIDS.length,
    answers: state.answers, selected: question ? state.answers[question.id] : undefined,
    canNext, canBack: state.step > 0, isResult, result, select, next, back, restart,
  };
}
