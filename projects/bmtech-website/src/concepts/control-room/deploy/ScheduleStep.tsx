"use client";

import { STEP_TITLES } from "./titles";
import { useRef, useState } from "react";
import type { Slot } from "../../../core/scheduler";
import { formatSlotDate } from "../../../core/format";
import { btn, btnPrimary, h2Class } from "./ui";

interface Props {
  slots: readonly Slot[];
  initialSlotId: string;
  registerHeading: (node: HTMLHeadingElement | null) => void;
  onBack: () => void;
  /** Returns false when the slot cannot be booked (unknown or unavailable). */
  onConfirm: (slotId: string) => boolean;
}

export function ScheduleStep({ slots, initialSlotId, registerHeading, onBack, onConfirm }: Props) {
  const [choice, setChoice] = useState(initialSlotId);
  const [error, setError] = useState<string | null>(null);
  const group = useRef<HTMLFieldSetElement | null>(null);

  const days = [...new Set(slots.map((s) => s.date))];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (choice && onConfirm(choice)) return;
    setError(
      choice
        ? "That time is no longer available. Please choose another."
        : "Please choose a time before confirming.",
    );
    setChoice("");
    group.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
  };

  return (
    <section data-testid="step-schedule" aria-labelledby="h-schedule" className="mt-8">
      <h2 id="h-schedule" ref={registerHeading} tabIndex={-1} className={h2Class}>
        {STEP_TITLES.schedule}
      </h2>
      <p className="mt-2 max-w-prose text-cr-ink-muted">
        Pick a time for a consultation. Times are shown in your local time, simulated: no real
        booking is made.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 max-w-3xl">
        {error && (
          <p
            role="alert"
            data-testid="schedule-error"
            id="schedule-error"
            className="mb-5 rounded-cr border border-cr-line-strong bg-cr-surface-raised p-3 font-medium"
          >
            {error}
          </p>
        )}
        <fieldset
          ref={group}
          aria-describedby={error ? "schedule-error" : undefined}
          className="min-w-0 border-0 p-0"
        >
          <legend className="sr-only">Available times, local time, simulated</legend>
          {days.map((d) => (
            <div key={d} className="mb-6">
              <h3 className="border-b border-cr-line-strong pb-1 text-xl font-semibold">
                {formatSlotDate(d)}
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {slots
                  .filter((s) => s.date === d)
                  .map((s) => (
                    <label
                      key={s.id}
                      className={`flex min-h-11 items-center gap-3 rounded-cr border border-cr-line-strong px-3 py-2 ${
                        s.available
                          ? "cursor-pointer bg-cr-surface-raised"
                          : "text-cr-ink-muted opacity-80"
                      }`}
                    >
                      <input
                        type="radio"
                        name="slot"
                        value={s.id}
                        disabled={!s.available}
                        checked={choice === s.id}
                        onChange={() => {
                          setChoice(s.id);
                          setError(null);
                        }}
                        className="h-5 w-5 shrink-0 accent-cr-accent"
                      />
                      <span className="font-cr-mono">{s.time}</span>
                      {!s.available && <span className="text-sm">(unavailable)</span>}
                    </label>
                  ))}
              </div>
            </div>
          ))}
        </fieldset>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className={btn}>
            Back to result
          </button>
          <button type="submit" className={btnPrimary}>
            Confirm slot
          </button>
        </div>
      </form>
    </section>
  );
}
