import { firm, type FirmConfig } from "./firm.config";

type ClockConfig = Pick<FirmConfig, "timezone" | "officeHours" | "closedDates">;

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
