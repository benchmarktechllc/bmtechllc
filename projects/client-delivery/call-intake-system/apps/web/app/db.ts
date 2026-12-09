import "server-only";
import { createDb } from "@intake/core/db";
import { loadDbEnv } from "@intake/core/env";

let conn: ReturnType<typeof createDb> | undefined;

/** One connection pool per server process, created on first use (not at build time). */
export function db() {
  conn ??= createDb(loadDbEnv().DATABASE_URL);
  return conn.db;
}
