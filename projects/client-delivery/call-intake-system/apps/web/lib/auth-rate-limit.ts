import { clientIp, waitMessage } from "./sign-in-guard";
import { FailureLimiter } from "./rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const PER_EMAIL = 5;
const PER_IP = 20;

/**
 * Brute-force limit for POST /api/auth/sign-in/email, the endpoint behind the
 * form's server action. Same thresholds as the form guard: 5 failed sign-ins
 * per email and 20 per address per 15 minutes, counted per `cf-connecting-ip`.
 * Requests without that header (localhost, SSH tunnel) are never limited, so
 * local sign-in behaves as it did before the public link. Only failed sign-ins
 * (4xx) count; a good sign-in clears that email's failures.
 */
export class AuthSignInLimiter {
  private readonly byEmail = new FailureLimiter({ limit: PER_EMAIL, windowMs: WINDOW_MS });
  private readonly byIp = new FailureLimiter({ limit: PER_IP, windowMs: WINDOW_MS });

  check(email: string | null, ip: string): { blocked: boolean; retryAfterSeconds: number } {
    const a = email ? this.byEmail.check(email) : { blocked: false, retryAfterSeconds: 0 };
    const b = this.byIp.check(ip);
    return {
      blocked: a.blocked || b.blocked,
      retryAfterSeconds: Math.max(a.retryAfterSeconds, b.retryAfterSeconds),
    };
  }

  fail(email: string | null, ip: string): void {
    if (email) this.byEmail.record(email);
    this.byIp.record(ip);
  }

  succeed(email: string | null): void {
    if (email) this.byEmail.reset(email);
  }
}

const g = globalThis as { __intakeAuthSignInLimiter?: AuthSignInLimiter };
export function authSignInLimiter(): AuthSignInLimiter {
  return (g.__intakeAuthSignInLimiter ??= new AuthSignInLimiter());
}

const isSignIn = (request: Request) =>
  request.method === "POST" &&
  new URL(request.url).pathname.replace(/\/+$/, "").endsWith("/api/auth/sign-in/email");

async function emailOf(request: Request): Promise<string | null> {
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    return typeof body.email === "string" && body.email.trim()
      ? body.email.trim().toLowerCase()
      : null;
  } catch {
    return null;
  }
}

/** Wraps Better Auth's handler so the sign-in endpoint is limited by our own, testable counter. */
export async function withSignInRateLimit(
  request: Request,
  handler: (request: Request) => Promise<Response> | Response,
  limiter: AuthSignInLimiter = authSignInLimiter(),
): Promise<Response> {
  const ip = clientIp(request.headers);
  if (ip === null || !isSignIn(request)) return handler(request);
  const email = await emailOf(request);
  const gate = limiter.check(email, ip);
  if (gate.blocked) {
    return new Response(JSON.stringify({ message: waitMessage(gate.retryAfterSeconds) }), {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": String(gate.retryAfterSeconds),
        "cache-control": "no-store",
      },
    });
  }
  const response = await handler(request);
  if (response.status >= 400 && response.status < 500 && response.status !== 429) {
    limiter.fail(email, ip);
  } else if (response.ok) {
    limiter.succeed(email);
  }
  return response;
}
