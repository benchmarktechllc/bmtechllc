// Shared form validation helpers. Deterministic plain code.
import type { AttachmentMeta } from "./types";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export const MAX_ATTACHMENTS = 10;

export const EMAIL_MESSAGE = "Enter an email address like name@company.com";
export const REQUIRED_MESSAGE = "This field is required";

export function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function isPhone(v: string): boolean {
  return v.replace(/\D/g, "").length >= 10;
}

export function validateAttachments(
  list: readonly AttachmentMeta[],
): string | undefined {
  return list.length > MAX_ATTACHMENTS
    ? `Attach up to ${MAX_ATTACHMENTS} files`
    : undefined;
}

export function isBlank(v: string): boolean {
  return v.trim() === "";
}
