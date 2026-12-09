/**
 * Normalises a US phone number to E.164 (+1XXXXXXXXXX) so the same number
 * spoken or shown in different ways matches. Returns null if it isn't a
 * 10-digit US number (with or without the leading 1).
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

/** Name comparison key: trimmed, single-spaced, lower case. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}
