import { FailureLimiter } from "./rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const PER_EMAIL = 5;
const PER_IP = 20;

/**
 * The client address Cloudflare saw. Only `cf-connecting-ip` is trusted: the
 * dashboard's host port is bound to localhost, so the quick tunnel is the only
 * way to reach it from outside and it always sets this header. With no header
 * the request came over localhost or the SSH tunnel, and null means "not
 * limited": local sign-in behaves exactly as it did before the public link.
 */
export function clientIp(headers: Headers): string | null {
  return headers.get("cf-connecting-ip")?.trim() || null;
}

/**
 * Brute-force limit for the sign-in form. Better Auth's own limiter only runs
 * in its HTTP handler, and the form's server action calls the API directly,
 * so it needs this one: 5 failures per email and 20 per address per 15 minutes.
 */
export class SignInGuard {
  private readonly byEmail = new FailureLimiter({ limit: PER_EMAIL, windowMs: WINDOW_MS });
  private readonly byIp = new FailureLimiter({ limit: PER_IP, windowMs: WINDOW_MS });

  private static email(email: string) {
    return email.trim().toLowerCase();
  }

  check(email: string, ip: string | null): { blocked: boolean; retryAfterSeconds: number } {
    if (ip === null) return { blocked: false, retryAfterSeconds: 0 };
    const a = this.byEmail.check(SignInGuard.email(email));
    const b = this.byIp.check(ip);
    return {
      blocked: a.blocked || b.blocked,
      retryAfterSeconds: Math.max(a.retryAfterSeconds, b.retryAfterSeconds),
    };
  }

  fail(email: string, ip: string | null): void {
    if (ip === null) return;
    this.byEmail.record(SignInGuard.email(email));
    this.byIp.record(ip);
  }

  succeed(email: string): void {
    this.byEmail.reset(SignInGuard.email(email));
  }
}

const globalForGuard = globalThis as { __intakeSignInGuard?: SignInGuard };

/** One per server process, shared by every route bundle. */
export function signInGuard(): SignInGuard {
  return (globalForGuard.__intakeSignInGuard ??= new SignInGuard());
}

/** Failed current-password tries on the change-password page, per staff member. */
const globalForPw = globalThis as { __intakePasswordLimiter?: FailureLimiter };
export function passwordChangeLimiter(): FailureLimiter {
  return (globalForPw.__intakePasswordLimiter ??= new FailureLimiter({
    limit: PER_EMAIL,
    windowMs: WINDOW_MS,
  }));
}

export function waitMessage(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
