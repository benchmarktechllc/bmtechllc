import { firm } from "@intake/core/firm";
import type { BadgeTone } from "../components/ui/badge";

const dateTime = new Intl.DateTimeFormat("en-US", {
  timeZone: firm.timezone,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateOnly = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});

/** A UTC instant shown in the firm's timezone, e.g. "Dec 11, 10:42 AM". */
export const formatTime = (d: Date) => dateTime.format(d);

/** A local YYYY-MM-DD date, e.g. "Mon, Dec 14". */
export const formatDate = (iso: string) => dateOnly.format(new Date(`${iso}T00:00:00Z`));

/** "personal_injury" → "Personal injury". */
export function label(value: string | null | undefined): string {
  if (!value) return "—";
  const s = value.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const TASK_LABEL: Record<string, string> = {
  confirm_consultation: "Confirm consultation",
  callback: "Callback",
  escalation: "Escalation",
  follow_up: "Follow-up",
};

export const OUTCOME_TONE: Record<string, BadgeTone> = {
  escalated: "red",
  failed: "orange",
  booked: "green",
  callback: "blue",
  info_only: "neutral",
  abandoned: "neutral",
};

export const URGENCY_TONE: Record<string, BadgeTone> = {
  emergency: "red",
  high: "orange",
  medium: "amber",
  low: "neutral",
};

export const TIMEZONE_LABEL = firm.timezone;
