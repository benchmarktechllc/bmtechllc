import { firm, type FirmConfig } from "./firm.config";

/** The firm.config.ts fields the clock uses, widened so tests can pass other values. */
interface ClockConfig {
  timezone: string;
  officeHours: FirmConfig["officeHours"];
  closedDates: readonly string[];
}

export interface LocalTime {
  /** YYYY-MM-DD in the firm's timezone. */
  date: string;
  /** 0 = Sunday. */
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Minutes since local midnight. */
  minutes: number;
  /** For the model, e.g. "Wednesday, December 9, 2026, 3:42 PM". */
  spoken: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function localTime(now: Date, config: ClockConfig = firm): LocalTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: config.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekday = WEEKDAYS.indexOf(parts.weekday as (typeof WEEKDAYS)[number]);
  const spoken = new Intl.DateTimeFormat("en-US", {
    timeZone: config.timezone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: weekday as LocalTime["weekday"],
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    spoken,
  };
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Open during configured hours on a day that is not a closed date. */
export function isOfficeOpen(now: Date, config: ClockConfig = firm): boolean {
  const t = localTime(now, config);
  if (config.closedDates.includes(t.date)) return false;
  const hours = config.officeHours[t.weekday];
  if (!hours) return false;
  return t.minutes >= toMinutes(hours.open) && t.minutes < toMinutes(hours.close);
}

/** The instant's wall-clock reading in `timeZone`, as if that reading were UTC. */
function wallClockMs(instant: number, timeZone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(instant))
      .map((x) => [x.type, Number(x.value)]),
  ) as Record<string, number>;
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

/**
 * The UTC instant of a local wall-clock time in `timeZone`. Correct on both
 * sides of a DST change. A time inside the spring-forward gap (never used for
 * office hours) resolves to the later offset.
 */
export function zonedTimeToUtc(date: string, minutes: number, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, Math.floor(minutes / 60), minutes % 60);
  const first = guess - (wallClockMs(guess, timeZone) - guess);
  const second = guess - (wallClockMs(first, timeZone) - first);
  return new Date(second);
}

/** A local YYYY-MM-DD date plus `days` calendar days. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** Weekday (0 = Sunday) of a local YYYY-MM-DD date. */
export function weekdayOf(date: string): LocalTime["weekday"] {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() as LocalTime["weekday"];
}

/** Office opening hours of a local date in minutes, or null when the office is closed all day. */
export function officeHoursOn(
  date: string,
  config: ClockConfig = firm,
): { open: number; close: number } | null {
  if (config.closedDates.includes(date)) return null;
  const hours = config.officeHours[weekdayOf(date)];
  return hours ? { open: toMinutes(hours.open), close: toMinutes(hours.close) } : null;
}

/** A local YYYY-MM-DD date as the assistant should say it, e.g. "Friday, December 11". */
export function spokenDate(date: string, config: { timezone: string } = firm): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: config.timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(zonedTimeToUtc(date, 12 * 60, config.timezone));
}

/** A start time as the assistant should say it, e.g. "Friday, December 11 at 9:30 AM". */
export function spokenSlot(start: Date, config: { timezone: string } = firm): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: config.timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(start);
}
