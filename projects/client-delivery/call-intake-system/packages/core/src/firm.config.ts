/**
 * Firm-specific values. This file is the only place firm text lives.
 * Everything here is fictional: Gavelhead is not a real firm.
 */
export const firm = {
  firmName: "Gavelhead",
  /** IANA timezone. Office hours, closed dates and spoken times use it. */
  timezone: "America/New_York",
  /** Weekday (0 = Sunday) to opening hours, 24-hour "HH:MM" local time. Missing days are closed. */
  officeHours: {
    1: { open: "09:00", close: "17:00" },
    2: { open: "09:00", close: "17:00" },
    3: { open: "09:00", close: "17:00" },
    4: { open: "09:00", close: "17:00" },
    5: { open: "09:00", close: "17:00" },
  } as Partial<Record<0 | 1 | 2 | 3 | 4 | 5 | 6, { open: string; close: string }>>,
  /** Local dates (YYYY-MM-DD) the office is closed all day. They count as after hours. */
  closedDates: ["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"] as readonly string[],
  /** Consultation length; slots start every this many minutes within office hours. */
  slotMinutes: 30,
  /** Attorneys who take consultations. One slot row per attorney per time. */
  consultingAttorneys: 2,
  /** How many local days ahead (today included) slots are generated. */
  slotDaysAhead: 14,
  /** Times starting sooner than this are not offered or booked. */
  minNoticeMinutes: 120,
  /** The only thing the assistant may say about fees. Any other fee talk is banned. */
  feeStatement: "The first consultation is free and lasts about thirty minutes.",
  /** Spoken before every call ends, word for word. */
  closingLine: "Just so you know, this call doesn't make you a client of the firm.",
  /** Added right after the closing line, only on a call where a consultation was booked. */
  closingConsultationLine: "The attorney will go over that at your consultation.",
  /**
   * Spoken when the system fails (model error, timeout, refusal, database
   * error, long silence). The call ends after it; staff get an urgent follow-up.
   */
  fallbackLine:
    "I'm sorry, I'm having trouble on my end right now. Someone from the office will call you back.",
  /** Said when a caller objects to transcription. Must say "not saved", never "not processed". */
  consentObjectionReply:
    "Understood. The transcript of this call is not saved, and what was stored so far has been deleted. We can keep going.",
} as const;

export type FirmConfig = typeof firm;

export const PRACTICE_AREAS = [
  "immigration",
  "personal_injury",
  "family",
  "criminal_defense",
  "business",
  "landlord_tenant",
  "other",
] as const;

export type PracticeArea = (typeof PRACTICE_AREAS)[number];
