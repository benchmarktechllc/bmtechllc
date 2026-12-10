import { createDb, generateSlots, recordCallEnd, startCall } from "@intake/core/db";
import { anthropicClient, CallSession } from "@intake/core/engine";
import { runMigrations } from "@intake/core/migrate";
import { loadVoiceEnv } from "@intake/core/env";
import { buildApp } from "./app";

const env = loadVoiceEnv();
const { db, close } = createDb(env.DATABASE_URL);
await runMigrations(db);
// Reads ANTHROPIC_API_KEY, which loadVoiceEnv has checked.
const client = anthropicClient();

const app = await buildApp({
  authToken: env.TWILIO_AUTH_TOKEN,
  publicBaseUrl: env.PUBLIC_BASE_URL,
  logger: { level: env.LOG_LEVEL },
  store: {
    startCall: (input) => startCall(db, input),
    recordCallEnd: (callSid) => recordCallEnd(db, callSid),
  },
  openSession: ({ callId, callSid, callerNumber, log }) =>
    new CallSession({
      db,
      callId,
      callSid,
      callerNumber,
      client,
      log,
      fallbackFile: env.FALLBACK_TASKS_FILE,
    }),
});

// Consultation slots: at startup and daily. Idempotent, so restarts and overlaps are harmless.
const refreshSlots = async () => {
  try {
    const added = await generateSlots(db);
    app.log.info({ added }, "slots: generated");
  } catch (err) {
    app.log.error(
      { errName: err instanceof Error ? err.name : typeof err },
      "slots: generation failed",
    );
  }
};
await refreshSlots();
const slotTimer = setInterval(() => void refreshSlots(), 24 * 60 * 60 * 1000);
slotTimer.unref();

const shutdown = async () => {
  clearInterval(slotTimer);
  await app.close();
  await close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
