import { randomUUID } from "node:crypto";
import type { ModelClient, StreamLike } from "@intake/core/engine";

// Types taken from the engine's client interface (the voice app doesn't depend on the SDK).
type Params = Parameters<ModelClient["stream"]>[0];
type Message = Awaited<ReturnType<StreamLike["finalMessage"]>>;
type Block = Message["content"][number];

export const text = (t: string): Block => ({ type: "text", text: t, citations: null }) as Block;
export const toolUse = (name: string, input: unknown): Block =>
  ({
    type: "tool_use",
    id: `toolu_${randomUUID()}`,
    name,
    input,
    caller: { type: "direct" },
  }) as Block;

export interface Step {
  content: Block[];
  stop: NonNullable<Message["stop_reason"]>;
  /** Stream only this many tokens of the text, then wait until the request is aborted. */
  hangAfterTokens?: number;
  /** Wait this long (until aborted) before streaming anything, like a slow first token. */
  delayMs?: number;
}

function message(step: Step): Message {
  return {
    id: `msg_${randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "fake",
    content: step.content,
    stop_reason: step.stop,
    stop_sequence: null,
    stop_details: null,
    usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 },
  } as unknown as Message;
}

/** Text split into word tokens that keep their spaces, as a model streams them. */
const tokens = (t: string) => t.match(/\S+\s*/g) ?? [];

/**
 * Replays scripted responses, streaming text word by word, and records a deep
 * copy of every request. Honors the abort signal like the SDK: finalMessage()
 * rejects once the signal is aborted.
 */
export function fakeModel(script: Step[]) {
  const requests: Params[] = [];
  const client: ModelClient = {
    stream(params, options) {
      requests.push(structuredClone(params));
      const step = script.shift();
      if (!step) throw new Error("no scripted response left");
      const signal = options?.signal;
      const listeners: ((d: string) => void)[] = [];
      const aborted = () =>
        Object.assign(new Error("Request was aborted."), { name: "AbortError" });
      return {
        on: (_e: "text", l: (d: string) => void) => listeners.push(l),
        finalMessage: async () => {
          let sent = 0;
          if (step.delayMs) {
            await new Promise<void>((resolve) => {
              const t = setTimeout(resolve, step.delayMs);
              signal?.addEventListener("abort", () => {
                clearTimeout(t);
                resolve();
              });
            });
          }
          for (const block of step.content) {
            if (block.type !== "text") continue;
            for (const tok of tokens(block.text)) {
              if (step.hangAfterTokens !== undefined && sent >= step.hangAfterTokens) {
                await new Promise<void>((resolve) => {
                  if (signal?.aborted) resolve();
                  signal?.addEventListener("abort", () => resolve());
                });
              }
              if (signal?.aborted) throw aborted();
              listeners.forEach((l) => l(tok));
              sent++;
              await new Promise((r) => setImmediate(r));
            }
          }
          if (signal?.aborted) throw aborted();
          return message(step);
        },
      };
    },
  };
  return { client, requests };
}
