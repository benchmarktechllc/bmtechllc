/**
 * Normalises a US phone number to E.164 (+1XXXXXXXXXX) so the same number
 * spoken or shown in different ways matches. Returns null if it isn't a
 * 10-digit US number (with or without the leading 1), or if its area code
 * starts with 0 or 1, which no US area code does (so a local number from
 * another country, such as "0900000101", isn't read as +10900000101).
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  const national =
    digits.length === 10
      ? digits
      : digits.length === 11 && digits.startsWith("1")
        ? digits.slice(1)
        : null;
  if (!national || /^[01]/.test(national)) return null;
  return `+1${national}`;
}

/**
 * Values Twilio sends in `From` when the caller ID is withheld (anonymous,
 * restricted, unavailable, private). They look like E.164 but are not numbers.
 */
const TWILIO_WITHHELD = new Set(["+266696687", "+7378742833", "+2562533", "+8656696"]);

/**
 * The caller ID as Twilio sends it, normalised. A US number goes through
 * normalizePhone; any other number is kept as E.164 (`+` then 8 to 15 digits,
 * first digit not 0), so callers from outside the US are not treated as
 * blocked. Returns null when the caller ID is missing, withheld or not E.164.
 */
export function normalizeCallerId(input: string | null | undefined): string | null {
  const raw = input?.trim();
  if (!raw || TWILIO_WITHHELD.has(raw)) return null;
  const us = normalizePhone(raw);
  if (us) return us;
  return /^\+[1-9]\d{7,14}$/.test(raw) && !raw.startsWith("+1") ? raw : null;
}

/**
 * A phone number the caller confirmed or gave aloud. Numbers said aloud must
 * be US numbers, except the caller's own caller ID read back and confirmed,
 * which may be international (matched on its digits, with or without `+`).
 */
export function normalizeStatedPhone(
  input: string | null | undefined,
  callerNumber: string | null | undefined,
): string | null {
  const us = normalizePhone(input);
  if (us) return us;
  const callerId = normalizeCallerId(callerNumber);
  if (!input || !callerId) return null;
  return input.replace(/\D/g, "") === callerId.slice(1) ? callerId : null;
}

/** Name comparison key: trimmed, single-spaced, lower case. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}
