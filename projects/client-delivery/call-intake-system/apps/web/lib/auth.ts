import "server-only";
import { createStaffAuth, type StaffAuth } from "@intake/core/auth";
import { loadWebEnv } from "@intake/core/env";
import { nextCookies } from "better-auth/next-js";
import { db } from "../app/db";

let auth: StaffAuth | undefined;

/** Created on first use, not at build time (the build has no secrets). */
export function getAuth(): StaffAuth {
  if (!auth) {
    const env = loadWebEnv();
    auth = createStaffAuth(db(), {
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      // The SSH tunnel can be opened on either name.
      trustedOrigins: ["http://localhost:3000", "http://127.0.0.1:3000"],
      plugins: [nextCookies()],
    });
  }
  return auth;
}
