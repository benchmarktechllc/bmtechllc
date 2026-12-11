import { MIN_PASSWORD_LENGTH } from "@intake/core/db";

/** Checks the change-password form. Returns the message to show, or null when it's fine. */
export function checkNewPassword(input: {
  current: string;
  next: string;
  confirm: string;
}): string | null {
  if (!input.current) return "Enter your current password.";
  if (input.next.length < MIN_PASSWORD_LENGTH) {
    return `The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (input.next !== input.confirm) return "The new passwords don't match.";
  if (input.next === input.current) return "Choose a different password from your current one.";
  return null;
}
