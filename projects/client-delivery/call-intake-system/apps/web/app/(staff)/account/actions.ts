"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { getAuth } from "../../../lib/auth";
import { checkNewPassword } from "../../../lib/password";
import { clientIp, passwordChangeLimiter, waitMessage } from "../../../lib/sign-in-guard";
import { requireStaff } from "../../../lib/session";

export interface ChangePasswordState {
  error: string | null;
  done: boolean;
}

/** Changes the signed-in staff member's own password and signs their other sessions out. */
export async function changePassword(
  _prev: ChangePasswordState,
  form: FormData,
): Promise<ChangePasswordState> {
  const staff = await requireStaff();
  const current = String(form.get("currentPassword") ?? "");
  const next = String(form.get("newPassword") ?? "");
  const confirm = String(form.get("confirmPassword") ?? "");
  const problem = checkNewPassword({ current, next, confirm });
  if (problem) return { error: problem, done: false };

  // The action calls the API directly, so Better Auth's own limiter doesn't see it.
  // Only for requests that came through the tunnel; localhost behaves as before.
  const reqHeaders = await headers();
  const limited = clientIp(reqHeaders) !== null;
  const limiter = passwordChangeLimiter();
  const gate = limited ? limiter.check(staff.id) : { blocked: false, retryAfterSeconds: 0 };
  if (gate.blocked) return { error: waitMessage(gate.retryAfterSeconds), done: false };
  try {
    await getAuth().api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
      headers: reqHeaders,
    });
  } catch (err) {
    if (err instanceof APIError) {
      if (limited) limiter.record(staff.id);
      return {
        error: "Your current password is wrong, or the new one isn't allowed.",
        done: false,
      };
    }
    throw err;
  }
  limiter.reset(staff.id);
  return { error: null, done: true };
}
