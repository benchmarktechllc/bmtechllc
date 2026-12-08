// Shared conversion-path copy (Fable audit). One source for the call length, the first-conversation line and the data note,
// so all three variants say the same thing. No prices; hours only.

/** The ONE call length (the configured Cal.com event is 30 minutes). */
export const CALL_MINUTES = 30;
export const CALL_LABEL = `${CALL_MINUTES}-minute`;

/** What the first conversation is: how long, that it is free, and what the visitor keeps. Sits under every primary "book" CTA. */
export const FIRST_CONVERSATION_LINE = `A free ${CALL_LABEL} call about one process. You keep the written write-up either way.`;

/** Short data-handling note. Every sentence is copied verbatim from the security block (security.ts); the locked FB-F spec checks that. */
export const DATA_NOTE = "We use business API plans that keep your content out of model training. Access sits in accounts you control. We agree on retention before work starts and delete our working copies when asked.";

/** FAQ ids shown on the conversation path (intake routes): cost, timeline, ownership. The data note completes the four. */
export const PATH_FAQ_IDS = ["cost", "time", "owner"] as const;
