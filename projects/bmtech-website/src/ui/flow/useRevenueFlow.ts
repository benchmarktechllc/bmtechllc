"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { agents, assessmentQuestions } from "../../content";
import { scoreAssessment } from "../../core/assessment";
import {
  FLOW_STEPS,
  resolveStep,
  restoreSlot,
  validateIntake,
  type FlowStep,
  type IntakeAnswers,
} from "../../core/flow";
import { ROI_LIMITS, type RoiField } from "../../core/roi";
import {
  generateSlots,
  localDateKey,
  msUntilNextLocalMidnight,
  selectSlot,
} from "../../core/scheduler";
import { clearAll, type Store } from "../../core/store";
import type { createFlowStores } from "../../core/flow/stores";

/** The five persisted flow stores of one concept. */
export type FlowStores = ReturnType<typeof createFlowStores>;
/** Step names for the progress list and live-region announcements. */
export type StepTitles = Record<FlowStep, string>;

const useStore = <T>(s: Store<T>): T =>
  useSyncExternalStore(s.subscribe, s.get, s.getServerSnapshot);
const useStatus = (s: Store<unknown>) =>
  useSyncExternalStore(s.subscribe, s.status, s.getServerStatus);
const noop = () => () => {};

function subscribeLocalDate(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        onChange();
        arm();
      },
      msUntilNextLocalMidnight(new Date()) + 50,
    );
  };
  const wake = () => {
    onChange();
    arm();
  };
  arm();
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("focus", wake);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("focus", wake);
  };
}

/** Local date key (YYYY-MM-DD); changes at local midnight and on tab focus/visibility. "" on the server. */
export function useLocalDateKey(): string {
  return useSyncExternalStore(
    subscribeLocalDate,
    () => localDateKey(new Date()),
    () => "",
  );
}

/** Returns a callback ref for the step heading; focuses it on a step change, not on first load. */
function useFocusOnStepChange(hydrated: boolean, step: FlowStep) {
  const node = useRef<HTMLHeadingElement | null>(null);
  const prev = useRef<FlowStep | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (prev.current !== null && prev.current !== step) node.current?.focus();
    prev.current = step;
  }, [hydrated, step]);
  return useCallback((n: HTMLHeadingElement | null) => {
    node.current = n;
  }, []);
}

/** Shared state machine of the ROI -> intake -> assessment -> result -> schedule -> confirmed flow. */
export function useRevenueFlow(stores: FlowStores, titles: StepTitles) {
  const storedStep = useStore(stores.step);
  const roi = useStore(stores.roi);
  const intake = useStore(stores.intake);
  const answers = useStore(stores.answers);
  const chosen = useStore(stores.slot);
  const statuses = [
    useStatus(stores.step),
    useStatus(stores.roi),
    useStatus(stores.intake),
    useStatus(stores.answers),
    useStatus(stores.slot),
  ];
  const showNotice = statuses.some((s) => s.showNotice);
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [live, setLive] = useState("");
  const [resetKey, setResetKey] = useState(0);

  const dateKey = useLocalDateKey();
  const slots = useMemo(() => (dateKey ? generateSlots() : []), [dateKey]);
  const restored = restoreSlot(slots, chosen);
  const scored = scoreAssessment(assessmentQuestions, answers, agents);
  const step = resolveStep(storedStep, {
    intakeComplete: validateIntake(intake).ok,
    assessmentComplete: scored.ok,
    slotValid: restored !== null,
  });

  // Persist a downgrade (for example result -> assessment) so that completing the missing data
  // later does not jump straight past the step the user is working on.
  useEffect(() => {
    if (hydrated && step !== storedStep) stores.step.set(step);
  }, [hydrated, step, storedStep, stores]);

  const registerHeading = useFocusOnStepChange(hydrated, step);

  /** Announce in the polite region. Resetting first makes a repeated message announce again. */
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announce = useCallback((msg: string) => {
    clearTimeout(timer.current);
    setLive("");
    timer.current = setTimeout(() => setLive(msg), 80);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = useCallback(
    (next: FlowStep) => {
      stores.step.set(next);
      announce(`Step ${FLOW_STEPS.indexOf(next) + 1} of ${FLOW_STEPS.length}: ${titles[next]}`);
    },
    [announce, stores, titles],
  );

  const dismissNotice = useCallback(() => {
    Object.values(stores).forEach((s) => s.dismissNotice());
  }, [stores]);

  const clear = useCallback(() => {
    clearAll();
    setResetKey((k) => k + 1);
    announce("Your data has been cleared.");
  }, [announce]);

  /** Stores only values the ROI engine accepts; the share is capped at its maximum. */
  const setRoiField = useCallback(
    (field: RoiField, value: number) => {
      if (!Number.isFinite(value) || value < 0) return;
      const max = ROI_LIMITS[field];
      if (field !== "automationShare" && value > max) return;
      const v = Math.min(value, max);
      stores.roi.set({ ...stores.roi.get(), [field]: v });
    },
    [stores],
  );

  const setIntake = useCallback((next: IntakeAnswers) => stores.intake.set(next), [stores]);
  const setAnswer = useCallback(
    (questionId: string, option: number) =>
      stores.answers.set({ ...stores.answers.get(), [questionId]: option }),
    [stores],
  );
  const confirmSlot = useCallback(
    (slotId: string) => {
      const r = selectSlot(slots, slotId);
      if (!r.ok) return false;
      stores.slot.set({ slotId: r.value.slot.id, referenceCode: r.value.referenceCode });
      go("confirmed");
      return true;
    },
    [slots, go, stores],
  );

  return {
    hydrated,
    step,
    roi,
    intake,
    answers,
    scored,
    slots,
    restored,
    showNotice,
    live,
    resetKey,
    registerHeading,
    go,
    dismissNotice,
    clear,
    setRoiField,
    setIntake,
    setAnswer,
    confirmSlot,
  };
}
