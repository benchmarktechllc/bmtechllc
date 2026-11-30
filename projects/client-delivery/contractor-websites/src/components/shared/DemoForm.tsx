"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ErrorSummary, type ErrorItem } from "./ErrorSummary";
import { SimulatedBadge } from "./SimulatedBadge";
import { SimulatedNotice, SimulatedNoticeRegion } from "./SimulatedNotice";

/**
 * Form shell for simulated submits: a named form with a Simulated badge, an error
 * summary that takes focus after a failed submit, and a persistent live region for
 * the notice. Pass `<DemoFormNotice>` as `notice`.
 */
export function DemoForm({
  name,
  onSubmit,
  errors,
  notice,
  children,
}: {
  name: string;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  errors: ErrorItem[];
  notice?: ReactNode;
  children?: ReactNode;
}) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);

  // After each submit, once the new errors are rendered, move focus to the summary.
  useEffect(() => {
    if (attempt > 0 && errors.length > 0) summaryRef.current?.focus();
    // Only a new submit moves focus, not later edits to the errors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit(e);
    setAttempt((n) => n + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <SimulatedNoticeRegion>{notice}</SimulatedNoticeRegion>
      <form
        aria-label={name}
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-8"
      >
        <div className="flex flex-wrap items-center gap-3">
          <SimulatedBadge />
          <p className="text-muted text-sm">
            All fields are required unless marked optional.
          </p>
        </div>
        {errors.length > 0 ? (
          <ErrorSummary ref={summaryRef} items={errors} />
        ) : null}
        {children}
      </form>
    </div>
  );
}

/** The notice shown after a simulated submit. Takes focus when it appears. */
export function DemoFormNotice({
  show,
  children,
}: {
  show: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (show) ref.current?.focus();
  }, [show]);
  if (!show) return null;
  return (
    <div ref={ref} tabIndex={-1}>
      <SimulatedNotice>{children}</SimulatedNotice>
    </div>
  );
}
