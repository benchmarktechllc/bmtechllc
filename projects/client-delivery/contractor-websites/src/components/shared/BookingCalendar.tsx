"use client";

import { useEffect, useRef, useState } from "react";
import { SimulatedBadge } from "./SimulatedBadge";
import { SimulatedNotice, SimulatedNoticeRegion } from "./SimulatedNotice";
import {
  bookingsKey,
  hideBooked,
  parseBookedIds,
  withBooked,
} from "@/lib/booking-storage";
import { formatDayLabel, formatSlotLabel, nextDayISO } from "@/lib/slots";
import type { AvailabilityResponse, SiteId, Slot } from "@/lib/types";

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; slots: Slot[]; timezone: string };

function readBooked(site: SiteId): string[] {
  try {
    return parseBookedIds(localStorage.getItem(bookingsKey(site)));
  } catch {
    return [];
  }
}

function readableTimezone(timeZone: string): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "long",
    })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

function groupByDay(slots: Slot[]): { date: string; slots: Slot[] }[] {
  const groups: { date: string; slots: Slot[] }[] = [];
  for (const s of slots) {
    const last = groups[groups.length - 1];
    if (last && last.date === s.date) last.slots.push(s);
    else groups.push({ date: s.date, slots: [s] });
  }
  return groups;
}

export function BookingCalendar({
  site,
  days = 14,
  headingLevel = 2,
}: {
  site: SiteId;
  days?: number;
  /** Level of the day headings; keep it one below the page's current heading. */
  headingLevel?: 2 | 3;
}) {
  const DayHeading = `h${headingLevel}` as const;
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [booked, setBooked] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const noticeRef = useRef<HTMLDivElement>(null);

  // Move focus to the confirmation so it is not lost when the slot button unmounts.
  useEffect(() => {
    if (confirmation) noticeRef.current?.focus();
  }, [confirmation]);

  useEffect(() => {
    const controller = new AbortController();
    async function run() {
      try {
        const from = nextDayISO(new Date());
        const res = await fetch(
          `/api/sim/availability?site=${encodeURIComponent(site)}&from=${from}&days=${days}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`availability ${res.status}`);
        const data = (await res.json()) as AvailabilityResponse;
        setBooked(readBooked(site));
        setLoad({ kind: "ready", slots: data.slots, timezone: data.timezone });
      } catch {
        if (!controller.signal.aborted) setLoad({ kind: "error" });
      }
    }
    void run();
    return () => controller.abort();
  }, [site, days, attempt]);

  function retry() {
    setLoad({ kind: "loading" });
    setAttempt((n) => n + 1);
  }

  const open = load.kind === "ready" ? hideBooked(load.slots, booked) : [];
  const selected = open.find((s) => s.id === selectedId) ?? null;

  function confirm() {
    if (!selected || load.kind !== "ready") return;
    const next = withBooked(readBooked(site), selected.id);
    try {
      localStorage.setItem(bookingsKey(site), JSON.stringify(next));
    } catch {
      // Storage unavailable: the booking still holds for this page view.
    }
    setBooked(next);
    setSelectedId(null);
    setConfirmation(
      `${formatSlotLabel(selected)} (${readableTimezone(load.timezone)})`,
    );
  }

  return (
    <section
      aria-label="Book a consultation"
      className="border-border bg-surface rounded-theme border p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted text-sm">
          {load.kind === "ready"
            ? `Times shown in ${readableTimezone(load.timezone)}.`
            : "Pick a time for a first conversation."}
        </p>
        <SimulatedBadge />
      </div>

      {load.kind === "loading" ? (
        <p className="text-muted mt-6">Loading available times…</p>
      ) : null}

      {load.kind === "error" ? (
        <div className="mt-6" role="alert">
          <p>Couldn&apos;t load available times</p>
          <button
            type="button"
            onClick={retry}
            className="border-border rounded-theme hover:bg-bg mt-3 min-h-11 border px-4 py-2 text-sm transition-colors duration-(--motion-ms) motion-reduce:transition-none"
          >
            Retry
          </button>
        </div>
      ) : null}

      {load.kind === "ready" && open.length === 0 ? (
        <p className="mt-6">
          No times available in the next{" "}
          {days === 14 ? "two weeks" : `${days} days`}.
        </p>
      ) : null}

      {load.kind === "ready" && open.length > 0 ? (
        <div className="mt-6 flex flex-col gap-6">
          {groupByDay(open).map((g) => (
            <div key={g.date}>
              <DayHeading className="font-heading text-xl">
                {formatDayLabel(g.date)}
              </DayHeading>
              <ul className="mt-3 flex flex-wrap gap-3">
                {g.slots.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-pressed={s.id === selectedId}
                      onClick={() =>
                        setSelectedId(s.id === selectedId ? null : s.id)
                      }
                      className="border-border bg-bg text-fg rounded-theme aria-pressed:bg-accent aria-pressed:text-accent-fg aria-pressed:border-accent min-h-11 border px-4 py-2 text-sm transition-colors duration-(--motion-ms) motion-reduce:transition-none"
                    >
                      {formatSlotLabel(s)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-8">
        <button
          type="button"
          disabled={!selected}
          onClick={confirm}
          className="bg-accent text-accent-fg rounded-theme min-h-11 px-5 py-2 text-base transition-opacity duration-(--motion-ms) disabled:opacity-50 motion-reduce:transition-none"
        >
          Confirm booking
        </button>
      </div>

      <div className="mt-6">
        <SimulatedNoticeRegion>
          {confirmation ? (
            <div ref={noticeRef} tabIndex={-1}>
              <SimulatedNotice>
                <p className="mt-2">Consultation booked: {confirmation}</p>
              </SimulatedNotice>
            </div>
          ) : null}
        </SimulatedNoticeRegion>
      </div>
    </section>
  );
}
