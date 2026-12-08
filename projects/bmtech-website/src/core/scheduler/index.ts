import { err, ok, type Result } from "../result";

export interface Slot {
  id: string;
  index: number;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Wall-clock time, HH:MM, no time-zone conversion. */
  time: string;
  available: boolean;
}

export type Clock = () => Date;

const TIMES = ["10:00", "13:00", "15:30"] as const;
const WEEKDAYS = 10;
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const encoder = new TextEncoder();
const pad = (n: number) => String(n).padStart(2, "0");

/** The next 10 weekdays starting tomorrow, 3 times a day; every 4th slot is unavailable. */
export function generateSlots(clock: Clock = () => new Date()): Slot[] {
  const now = clock();
  if (Number.isNaN(now.getTime()))
    throw new RangeError("Scheduler clock returned an invalid Date.");
  const day = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const slots: Slot[] = [];
  let days = 0;
  while (days < WEEKDAYS) {
    day.setUTCDate(day.getUTCDate() + 1);
    const dow = day.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    days++;
    const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
    for (const time of TIMES) {
      const index = slots.length;
      slots.push({ id: `${date}T${time}`, index, date, time, available: (index + 1) % 4 !== 0 });
    }
  }
  return slots;
}

/** Deterministic simulated reference: "SIM-" + 6 Crockford base32 chars of an FNV-1a hash. */
export function referenceCode(slotId: string, salt = ""): string {
  let h = 0x811c9dc5;
  for (const ch of slotId + salt) {
    for (const byte of encoder.encode(ch)) {
      h ^= byte;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  let body = "";
  for (let i = 0; i < 6; i++) {
    body = CROCKFORD.charAt(h & 31) + body;
    h >>>= 5;
  }
  return `SIM-${body}`;
}

export function selectSlot(
  slots: readonly Slot[],
  slotId: string,
): Result<{ slot: Slot; referenceCode: string }, "unknown" | "unavailable"> {
  const slot = slots.find((s) => s.id === slotId);
  if (!slot) return err("unknown");
  if (!slot.available) return err("unavailable");
  return ok({ slot, referenceCode: referenceCode(slot.id) });
}
