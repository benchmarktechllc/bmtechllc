import { createDb, recordCallEnd, recordCallStart } from "@intake/core/db";
import { runMigrations } from "@intake/core/migrate";
import { loadVoiceEnv } from "@intake/core/env";
import { buildApp } from "./app";

const env = loadVoiceEnv();
const { db, close } = createDb(env.DATABASE_URL);
await runMigrations(db);

const app = await buildApp({
  authToken: env.TWILIO_AUTH_TOKEN,
  publicBaseUrl: env.PUBLIC_BASE_URL,
  logger: { level: env.LOG_LEVEL },
  store: {
    recordCallStart: (input) => recordCallStart(db, input),
    recordCallEnd: (callSid) => recordCallEnd(db, callSid),
  },
});

const shutdown = async () => {
  await app.close();
  await close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
