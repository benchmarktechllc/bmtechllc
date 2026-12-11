import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Db } from "./db";
import { schema } from "./db";
import { MIN_PASSWORD_LENGTH } from "./db/staff";

export interface StaffAuthOptions {
  secret: string;
  /** Where the dashboard is reached, e.g. http://localhost:3000 over the SSH tunnel. */
  baseURL: string;
  /** Other origins allowed to post the sign-in form (localhost and 127.0.0.1 both work). */
  trustedOrigins?: string[];
  plugins?: BetterAuthPlugin[];
}

/** Better Auth endpoints staff never use: switched off (404) so they can't be probed. */
const DISABLED_PATHS = [
  "/sign-up/email",
  "/request-password-reset",
  "/reset-password",
  "/forget-password",
  "/send-verification-email",
  "/verify-email",
  "/change-email",
  "/update-user",
  "/delete-user",
];

/**
 * Staff sign-in: email and password only. Sign-up is off, so the only accounts
 * are the ones the seed and staff scripts create. Telemetry is off (no outside
 * calls).
 *
 * Public exposure: the built-in limiter is on (in memory) and finds the client
 * from `cf-connecting-ip`, which Cloudflare sets and the dashboard's host port
 * is bound to localhost so nothing else can forge it. The limiter only guards
 * the HTTP handler; the sign-in form calls `api.signInEmail` directly and has
 * its own limiter (apps/web/lib/rate-limit.ts). The base URL's origin is always
 * trusted, so BETTER_AUTH_URL is the only way a public origin gets in.
 */
export function createStaffAuth(db: Db, options: StaffAuthOptions) {
  return betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: [new URL(options.baseURL).origin, ...(options.trustedOrigins ?? [])],
    // Better Auth's own limiter is off: the live test behind the tunnel saw no 429 from it,
    // and without a client IP it lumps every caller into one shared bucket. The sign-in
    // endpoint is limited instead by apps/web/lib/auth-rate-limit.ts, per cf-connecting-ip.
    rateLimit: { enabled: false },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      // Secure cookies only when the dashboard's address is https. Plain http://localhost keeps
      // ordinary cookies, so local sign-in works in every browser as before.
      useSecureCookies: options.baseURL.startsWith("https://"),
    },
    disabledPaths: DISABLED_PATHS,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.staffUsers,
        session: schema.staffSessions,
        account: schema.staffAccounts,
        verification: schema.staffVerifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    telemetry: { enabled: false },
    plugins: options.plugins ?? [],
  });
}

export type StaffAuth = ReturnType<typeof createStaffAuth>;
