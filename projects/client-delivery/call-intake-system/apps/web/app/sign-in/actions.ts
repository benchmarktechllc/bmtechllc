"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "../../lib/auth";
import { safeNext } from "../../lib/public-paths";
import { clientIp, signInGuard, waitMessage } from "../../lib/sign-in-guard";

export interface SignInState {
  error: string | null;
}

export async function signIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const reqHeaders = await headers();
  const ip = clientIp(reqHeaders);
  const guard = signInGuard();
  const gate = guard.check(email, ip);
  if (gate.blocked) return { error: waitMessage(gate.retryAfterSeconds) };
  try {
    await getAuth().api.signInEmail({ body: { email, password }, headers: reqHeaders });
  } catch (err) {
    if (err instanceof APIError) {
      guard.fail(email, ip);
      return { error: "Email or password is wrong." };
    }
    throw err;
  }
  guard.succeed(email);
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function signOut(): Promise<void> {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
