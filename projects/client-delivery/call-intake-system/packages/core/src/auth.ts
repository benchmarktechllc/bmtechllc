import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Db } from "./db";
import { schema } from "./db";

export interface StaffAuthOptions {
  secret: string;
  /** Where the dashboard is reached, e.g. http://localhost:3000 over the SSH tunnel. */
  baseURL: string;
  /** Other origins allowed to post the sign-in form (localhost and 127.0.0.1 both work). */
  trustedOrigins?: string[];
  plugins?: BetterAuthPlugin[];
}

/**
 * Staff sign-in: email and password only. Sign-up is off, so the only accounts
 * are the ones the seed script creates. Telemetry is off (no outside calls).
 */
export function createStaffAuth(db: Db, options: StaffAuthOptions) {
  return betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins ?? [],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.staffUsers,
        session: schema.staffSessions,
        account: schema.staffAccounts,
        verification: schema.staffVerifications,
      },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    telemetry: { enabled: false },
    plugins: options.plugins ?? [],
  });
}

export type StaffAuth = ReturnType<typeof createStaffAuth>;
