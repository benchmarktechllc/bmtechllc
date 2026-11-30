import { isSiteId } from "./sites";
import type { Availability, Slot, SiteId } from "./types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parts(iso: string): [number, number, number] {
  const m = DATE_RE.exec(iso);
  if (!m) throw new Error(`Not an ISO date: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isISODate(v: string): boolean {
  const m = DATE_RE.exec(v);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === d
  );
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function fromUTC(dt: Date): string {
  return `${String(dt.getUTCFullYear()).padStart(4, "0")}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = parts(iso);
  return fromUTC(new Date(Date.UTC(y, m - 1, d + n)));
}

function weekday(iso: string): number {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function toHHMM(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** Slots in [from, from + days). Wall-clock times in the availability timezone. */
export function generateSlots(
  av: Availability,
  from: string,
  days: number,
): Slot[] {
  const blackout = new Set(av.blackoutDates);
  const out: Slot[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(from, i);
    if (blackout.has(date)) continue;
    const dow = weekday(date);
    const ranges = av.weekly
      .filter((w) => w.day === dow)
      .sort((a, b) => a.start.localeCompare(b.start));
    for (const r of ranges) {
      const end = toMinutes(r.end);
      for (
        let t = toMinutes(r.start);
        t + av.slotMinutes <= end;
        t += av.slotMinutes
      ) {
        const start = toHHMM(t);
        out.push({
          id: `${date}T${start}`,
          date,
          start,
          end: toHHMM(t + av.slotMinutes),
        });
      }
    }
  }
  return out;
}

/** "Thu, Dec 10" */
export function formatDayLabel(date: string): string {
  const [, m, d] = parts(date);
  return `${DAY_NAMES[weekday(date)]}, ${MONTH_NAMES[m - 1]} ${d}`;
}

/** "Thu, Dec 10 at 10:00" */
export function formatSlotLabel(slot: Pick<Slot, "date" | "start">): string {
  return `${formatDayLabel(slot.date)} at ${slot.start}`;
}

/** Tomorrow's date from the given instant's local components. */
export function nextDayISO(now: Date): string {
  return fromUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1)),
  );
}

export type AvailabilityQuery =
  | { ok: true; site: SiteId; from: string; days: number }
  | { ok: false; status: 400; error: string };

const fail = (error: string): AvailabilityQuery => ({
  ok: false,
  status: 400,
  error,
});

export function parseAvailabilityQuery(p: URLSearchParams): AvailabilityQuery {
  const site = p.get("site");
  if (!site) return fail("Query parameter 'site' is required.");
  if (!isSiteId(site))
    return fail("Query parameter 'site' is not a known site.");
  const from = p.get("from");
  if (!from) return fail("Query parameter 'from' is required (YYYY-MM-DD).");
  if (!isISODate(from))
    return fail(
      "Query parameter 'from' must be a real date in YYYY-MM-DD format.",
    );
  const rawDays = p.get("days");
  let days = 14;
  if (rawDays !== null) {
    if (!/^\d+$/.test(rawDays))
      return fail("Query parameter 'days' must be an integer from 1 to 28.");
    days = Number(rawDays);
    if (days < 1 || days > 28)
      return fail("Query parameter 'days' must be an integer from 1 to 28.");
  }
  return { ok: true, site, from, days };
}
