import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "../db";
import { appendTurn } from "../db/intake";
import { greeting } from "../greeting";
import { callContext, systemPrompt } from "./prompt";
import {
  defaultHandlers,
  parseToolInput,
  toolDefinitions,
  type ToolContext,
  type ToolHandlers,
  type ToolOutcome,
} from "./tools";

export interface ModelConfig {
  model: string;
  effort: "low" | "medium" | "high";
  thinking: Anthropic.ThinkingConfigParam;
  maxTokens: number;
}

/** Starting point from DECISIONS.md: thinking off, low effort. */
export const SONNET: ModelConfig = {
  model: "claude-sonnet-5-5",
  effort: "low",
  thinking: { type: "between_tools" },
  maxTokens: 4096,
};

/**
 * The comparison model for live turns. Thinking off (Haiku takes "disabled",
 * not "between_tools") at low effort. Haiku 5.5 has no server-side refusal
 * fallback, so Slice 7 would need its own retry if it is chosen.
 */
export const HAIKU: ModelConfig = {
  model: "claude-haiku-5-5",
  effort: "low",
  thinking: { type: "disabled" },
  maxTokens: 4096,
};

/** Live-turn models the simulator and scenario runner can pick with --model. Opus is kept for summaries. */
export const LIVE_MODELS = { sonnet: SONNET, haiku: HAIKU } as const;

export function liveModel(name: string): ModelConfig {
  const config = LIVE_MODELS[name as keyof typeof LIVE_MODELS];
  if (!config)
    throw new Error(`Unknown model "${name}". Use one of: ${Object.keys(LIVE_MODELS).join(", ")}`);
  return config;
}

/** What the engine needs from a message stream; the SDK's MessageStream fits. */
export interface StreamLike {
  on(event: "text", listener: (delta: string) => void): unknown;
  finalMessage(): Promise<Anthropic.Message>;
}

export interface ModelClient {
  stream(params: Anthropic.MessageStreamParams, options?: { signal?: AbortSignal }): StreamLike;
}

export function anthropicClient(client = new Anthropic()): ModelClient {
  return { stream: (params, options) => client.messages.stream(params, options) };
}

/** Logger shape shared by pino and the simulator. Never pass transcript text to it. */
export interface EngineLog {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
  error(obj: object, msg: string): void;
}

export interface ToolCallRecord {
  name: string;
  input: unknown;
  isError: boolean;
}

export interface RequestStats {
  /** Request start to first text token, or null if the response had no text. */
  firstTextMs: number | null;
  totalMs: number;
  stopReason: Anthropic.StopReason | null;
  usage: Anthropic.Usage;
}

export interface TurnResult {
  /** Assistant text from each model response in this turn, in order. */
  replies: string[];
  toolCalls: ToolCallRecord[];
  requests: RequestStats[];
  ended: boolean;
  refused: boolean;
}

export interface SessionOptions {
  db: Db;
  callId: string;
  callSid: string;
  callerNumber: string | null;
  client: ModelClient;
  config?: ModelConfig;
  log: EngineLog;
  handlers?: ToolHandlers;
  now?: () => Date;
  /** Safety cap on model requests in one caller turn. */
  maxRequestsPerTurn?: number;
}

const SYSTEM: Anthropic.TextBlockParam[] = [
  { type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } },
];

/**
 * One phone call's conversation. The phone bridge (Slice 3), the simulator and
 * the scenario harness all drive it the same way: start(), then
 * handleCallerTurn() for each final caller utterance.
 *
 * History is append-only: nothing already sent to Claude is ever edited.
 */
export class CallSession {
  /** The in-memory conversation, also used for the post-call summary. */
  readonly messages: Anthropic.MessageParam[] = [];
  readonly toolCalls: ToolCallRecord[] = [];
  ended = false;

  private readonly config: ModelConfig;
  private readonly handlers: ToolHandlers;
  private readonly now: () => Date;
  private writes: Promise<unknown> = Promise.resolve();

  constructor(private readonly opts: SessionOptions) {
    this.config = opts.config ?? SONNET;
    this.handlers = opts.handlers ?? defaultHandlers;
    this.now = opts.now ?? (() => new Date());
  }

  /** Stores the greeting Twilio speaks as the first assistant turn. */
  async start(): Promise<void> {
    this.writeTurn("assistant", greeting());
    await this.flush();
  }

  /** Waits for pending transcript writes. */
  async flush(): Promise<void> {
    await this.writes;
  }

  async handleCallerTurn(
    text: string,
    hooks: { onText?: (delta: string) => void; signal?: AbortSignal } = {},
  ): Promise<TurnResult> {
    const result: TurnResult = {
      replies: [],
      toolCalls: [],
      requests: [],
      ended: false,
      refused: false,
    };
    if (this.ended) return result;

    this.writeTurn("caller", text);
    const content: Anthropic.TextBlockParam[] = [];
    if (this.messages.length === 0) {
      content.push({
        type: "text",
        text: callContext({ now: this.now(), callerNumber: this.opts.callerNumber }),
      });
    }
    content.push({ type: "text", text });
    this.messages.push({ role: "user", content });

    const maxRequests = this.opts.maxRequestsPerTurn ?? 8;
    for (let i = 0; i < maxRequests; i++) {
      const { message, stats } = await this.request(hooks);
      result.requests.push(stats);

      if (message.stop_reason === "refusal") {
        // Slice 7 adds the spoken fallback and the follow-up task.
        this.opts.log.warn(
          { callSid: this.opts.callSid, category: message.stop_details?.category ?? null },
          "engine: model refused",
        );
        result.refused = true;
        return result;
      }

      this.messages.push({ role: "assistant", content: message.content });
      const reply = message.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();
      if (reply) {
        result.replies.push(reply);
        this.writeTurn("assistant", reply);
      }

      const toolUses = message.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );
      if (toolUses.length === 0) return result;

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const use of toolUses) {
        const outcome =
          message.stop_reason === "max_tokens"
            ? { content: "Tool input was cut off. Try again.", isError: true }
            : await this.runTool(use);
        const record = { name: use.name, input: use.input, isError: !!outcome.isError };
        this.toolCalls.push(record);
        result.toolCalls.push(record);
        if ("endCall" in outcome && outcome.endCall) this.ended = true;
        toolResults.push({
          type: "tool_result",
          tool_use_id: use.id,
          content: outcome.content,
          ...(outcome.isError && { is_error: true }),
        });
      }
      this.messages.push({ role: "user", content: toolResults });

      if (this.ended) {
        result.ended = true;
        return result;
      }
    }
    this.opts.log.error({ callSid: this.opts.callSid }, "engine: too many requests in one turn");
    return result;
  }

  private async request(hooks: { onText?: (delta: string) => void; signal?: AbortSignal }) {
    const started = performance.now();
    let firstTextMs: number | null = null;
    const stream = this.opts.client.stream(
      {
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        thinking: this.config.thinking,
        output_config: { effort: this.config.effort },
        system: SYSTEM,
        tools: toolDefinitions,
        tool_choice: { type: "auto" },
        // Caches the conversation so far; the system breakpoint covers tools + system.
        cache_control: { type: "ephemeral" },
        messages: this.messages,
      },
      { signal: hooks.signal },
    );
    stream.on("text", (delta) => {
      if (firstTextMs === null) firstTextMs = performance.now() - started;
      hooks.onText?.(delta);
    });
    const message = await stream.finalMessage();
    const stats: RequestStats = {
      firstTextMs,
      totalMs: performance.now() - started,
      stopReason: message.stop_reason,
      usage: message.usage,
    };
    this.opts.log.info(
      {
        callSid: this.opts.callSid,
        model: message.model,
        stopReason: message.stop_reason,
        firstTextMs: firstTextMs === null ? null : Math.round(firstTextMs),
        totalMs: Math.round(stats.totalMs),
        inputTokens: message.usage.input_tokens,
        cacheReadTokens: message.usage.cache_read_input_tokens,
        cacheWriteTokens: message.usage.cache_creation_input_tokens,
        outputTokens: message.usage.output_tokens,
      },
      "engine: model response",
    );
    return { message, stats };
  }

  private async runTool(use: Anthropic.ToolUseBlock) {
    const parsed = parseToolInput(use.name, use.input);
    if (!parsed.ok) {
      this.opts.log.warn({ callSid: this.opts.callSid, tool: use.name }, "engine: bad tool input");
      return { content: JSON.stringify({ error: parsed.error }), isError: true };
    }
    try {
      // parseToolInput validated the input against this tool's schema.
      const handler = this.handlers[parsed.name] as (
        input: unknown,
        ctx: ToolContext,
      ) => Promise<ToolOutcome>;
      const outcome = await handler(parsed.input, { db: this.opts.db, callId: this.opts.callId });
      this.opts.log.info(
        { callSid: this.opts.callSid, tool: parsed.name, isError: !!outcome.isError },
        "engine: tool ran",
      );
      return outcome;
    } catch (err) {
      // Slice 7 turns this into the spoken fallback and an urgent task.
      this.opts.log.error(
        { callSid: this.opts.callSid, tool: parsed.name, ...errorFields(err) },
        "engine: tool failed",
      );
      return { content: JSON.stringify({ error: "The system had a problem." }), isError: true };
    }
  }

  /** Queues a transcript write so turns land in order without blocking the model request. */
  private writeTurn(speaker: "caller" | "assistant", text: string) {
    this.writes = this.writes.then(() =>
      appendTurn(this.opts.db, this.opts.callId, speaker, text).catch((err: unknown) => {
        // Slice 7 adds the failure path.
        this.opts.log.error(
          { callSid: this.opts.callSid, ...errorFields(err) },
          "engine: failed to store turn",
        );
      }),
    );
  }
}

/**
 * Loggable error fields. Database errors can carry query parameters (the
 * transcript text), so only the name and code are logged, never the message.
 */
export function errorFields(err: unknown): { errName: string; errCode?: string } {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return { errName: err.name, ...(typeof code === "string" && { errCode: code }) };
  }
  return { errName: typeof err };
}
