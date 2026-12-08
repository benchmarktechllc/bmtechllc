"use client";

import { referenceCode, type Slot } from "../../../core/scheduler";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import { formatSlotDate } from "../../../core/format";
import { h2Class } from "./ui";

interface Props {
  slot: Slot;
  registerHeading: (node: HTMLHeadingElement | null) => void;
}

export function ConfirmedStep({ slot, registerHeading }: Props) {
  return (
    <section data-testid="step-confirmed" aria-labelledby="h-confirmed" className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="h-confirmed" ref={registerHeading} tabIndex={-1} className={h2Class}>
          Confirmed
        </h2>
        <SimulatedBadge className="rounded-bp border border-bp-ink px-2 font-bp-mono text-xs" />
      </div>
      <div className="mt-4 max-w-3xl rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
        <p className="text-sm text-bp-ink-muted">Your consultation slot</p>
        <p data-testid="confirmation-slot" className="text-lg">
          {formatSlotDate(slot.date)}, {slot.time} (local time, simulated)
        </p>
        <p className="mt-3 text-sm text-bp-ink-muted">Reference</p>
        <p data-testid="confirmation-reference" className="font-bp-mono text-2xl">
          {referenceCode(slot.id)}
        </p>
      </div>
      <p className="mt-4 max-w-prose">
        This is a simulation: nothing left this device. No booking was made and nobody will contact
        you. The slot and reference are stored in this browser only.
      </p>
    </section>
  );
}
