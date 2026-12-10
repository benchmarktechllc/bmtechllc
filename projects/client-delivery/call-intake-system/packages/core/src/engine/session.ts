import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "../db";
import { noteUnheardConfirmation } from "../db/booking";
import { appendTurn } from "../db/intake";
import { resolveOutcome } from "../db/outcomes";
import { firm } from "../firm.config";
import { greeting } from "../greeting";
import { callContext, heardOnlyNote, systemPrompt } from "./prompt";
import { containsLine, splitHeard } from "./speech";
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
  /** The turn was cut short by its abort signal (caller interruption or a new prompt). */
  interrupted: boolean;
}

export interface TurnHooks {
  /** Each text token as the model streams it. */
  onText?: (delta: string) => void;
  /** After each model response's text is complete (before any tools run). */
  onResponseEnd?: () => void;
  /** Before the tools of a response run. `spokeText` is true when that response had text. */
  onBeforeTools?: (tools: string[], spokeText: boolean) => void;
  /** Aborts the model stream; tools already started still finish so history stays well formed. */
  signal?: AbortSignal;
}

/**
 * Whether the reply that followed a tool result reached the caller in full.
 * "full": the caller spoke after it without interrupting. "partial" / "none":
 * the caller interrupted it. "call_ended": the call ended before we knew.
 */
export type SpokenState = "full" | "partial" | "none" | "call_ended";

export interface AfterToolSpeech {
  tools: string[];
  spoken: SpokenState;
}

/**
 * Sets the call's outcome when it closes. The default applies the outcome
 * table (info only / abandoned and their follow-up tasks).
 */
export type OutcomeResolver = (input: { endedByAssistant: boolean }) => Promise<unknown>;

/** Writes one transcript turn. The default writes `call_turns` (skipped when consent is off). */
export type TurnWriter = (speaker: "caller" | "assistant", text: string) => Promise<unknown>;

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
  /** Replaces the `call_turns` writer (tests). */
  writeTurn?: TurnWriter;
  /** Replaces the outcome resolver run by finish() (tests). */
  resolveOutcome?: OutcomeResolver;
}

interface SpokenReply {
  text: string;
  /** Tools whose result this reply followed, if any. */
  afterTools: string[] | null;
  /** The first reply after a successful booking: the spoken confirmation. */
  confirmsBooking: boolean;
}

const SYSTEM: Anthropic.TextBlockParam[] = [
  { type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } },
];

/**
 * One phone call's conversation. The phone bridge, the simulator and the
 * scenario harness all drive it the same way: start(), handleCallerTurn() for
 * each final caller utterance, and finish() when the call ends. The phone also
 * calls interrupted() when the caller talks over a reply.
 *
 * History is append-only: nothing already sent to Claude is ever edited. What
 * the caller actually heard goes into `call_turns`, and an interruption becomes
 * a "caller heard only" note at the start of the next user turn.
 *
 * Assistant replies are held until we know how much the caller heard: the next
 * caller turn means all of it, an interruption means part of it, and the end of
 * the call means we can't tell (the full text is stored).
 */
export class CallSession {
  /** The in-memory conversation, also used for the post-call summary. */
  readonly messages: Anthropic.MessageParam[] = [];
  readonly toolCalls: ToolCallRecord[] = [];
  /** For each tool result followed by a reply, whether that reply was fully spoken. */
  readonly afterToolSpeech: AfterToolSpeech[] = [];
  ended = false;

  private readonly config: ModelConfig;
  private readonly handlers: ToolHandlers;
  private readonly now: () => Date;
  private writes: Promise<unknown> = Promise.resolve();
  /** Replies sent to the caller whose hearing isn't settled yet, oldest first. */
  private unsettled: SpokenReply[] = [];
  /** Set by interrupted(); sent as a note at the start of the next user turn. */
  private heardOnly: string | null = null;
  private finished = false;
  /** A booking committed on this call. */
  private booked = false;
  /** Set when a booking committed and no reply has followed it yet. */
  private confirmationDue = false;
  /** How much of the booking confirmation the caller heard, once known. */
  private confirmation: SpokenState | null = null;
  /** A reply so far contained the closing line; end_call is refused until then. */
  private closingSaid = false;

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

  async handleCallerTurn(text: string, hooks: TurnHooks = {}): Promise<TurnResult> {
    const result: TurnResult = {
      replies: [],
      toolCalls: [],
      requests: [],
      ended: false,
      refused: false,
      interrupted: false,
    };
    if (this.ended || this.finished) return result;

    // The caller spoke after our last replies without interrupting: they heard them.
    this.settle("full");
    this.writeTurn("caller", text);
    const content: Anthropic.TextBlockParam[] = [];
    if (this.messages.length === 0) {
      content.push({
        type: "text",
        text: callContext({ now: this.now(), callerNumber: this.opts.callerNumber }),
      });
    }
    if (this.heardOnly !== null) {
      content.push({ type: "text", text: heardOnlyNote(this.heardOnly) });
      this.heardOnly = null;
    }
    content.push({ type: "text", text });
    this.messages.push({ role: "user", content });

    const maxRequests = this.opts.maxRequestsPerTurn ?? 8;
    let afterTools: string[] | null = null;
    for (let i = 0; i < maxRequests; i++) {
      if (hooks.signal?.aborted) {
        result.interrupted = true;
        return result;
      }
      let partial = "";
      let response: Awaited<ReturnType<CallSession["request"]>>;
      try {
        response = await this.request({
          ...hooks,
          onText: (delta) => {
            partial += delta;
            hooks.onText?.(delta);
          },
        });
      } catch (err) {
        if (!hooks.signal?.aborted) throw err;
        // Cut off mid-stream. The partial response never enters the history;
        // whatever was already streamed may have been heard.
        if (partial.trim()) this.pushReply(partial.trim(), afterTools);
        this.opts.log.info({ callSid: this.opts.callSid }, "engine: response aborted");
        result.interrupted = true;
        return result;
      }
      const { message, stats } = response;
      result.requests.push(stats);
      hooks.onResponseEnd?.();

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
        this.pushReply(reply, afterTools);
        afterTools = null;
      }

      const toolUses = message.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );
      if (toolUses.length === 0) return result;
      hooks.onBeforeTools?.(
        toolUses.map((u) => u.name),
        reply.length > 0,
      );

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const use of toolUses) {
        const outcome =
          message.stop_reason === "max_tokens"
            ? { content: "Tool input was cut off. Try again.", isError: true }
            : use.name === "end_call" && !this.closingSaid
              ? this.closingLineFirst()
              : await this.runTool(use);
        const record = { name: use.name, input: use.input, isError: !!outcome.isError };
        this.toolCalls.push(record);
        result.toolCalls.push(record);
        if ("endCall" in outcome && outcome.endCall) this.ended = true;
        if ("booked" in outcome && outcome.booked) {
          this.booked = true;
          this.confirmationDue = true;
        }
        toolResults.push({
          type: "tool_result",
          tool_use_id: use.id,
          content: outcome.content,
          ...(outcome.isError && { is_error: true }),
        });
      }
      this.messages.push({ role: "user", content: toolResults });
      afterTools = [...(afterTools ?? []), ...toolUses.map((u) => u.name)];

      if (this.ended) {
        result.ended = true;
        return result;
      }
    }
    this.opts.log.error({ callSid: this.opts.callSid }, "engine: too many requests in one turn");
    return result;
  }

  /**
   * The caller talked over us and heard only `heard` (Twilio's
   * utteranceUntilInterrupt). Stores what was heard and queues the note for the
   * next request. Call it after the interrupted turn has returned.
   */
  interrupted(heard: string): void {
    if (this.finished) return;
    const replies = this.unsettled;
    this.unsettled = [];
    const { fullCount, partial } = splitHeard(
      replies.map((r) => r.text),
      heard,
    );
    replies.forEach((r, i) => {
      const said = i < fullCount ? r.text : i === fullCount ? partial : null;
      if (said) this.writeTurn("assistant", said);
      const state: SpokenState = i < fullCount ? "full" : said ? "partial" : "none";
      this.recordSpoken(r, state);
    });
    this.heardOnly = heard.trim();
    this.opts.log.info(
      { callSid: this.opts.callSid, repliesHeardInFull: fullCount, heardChars: heard.length },
      "engine: caller interrupted",
    );
  }

  /**
   * The call is over. Stores replies we couldn't confirm were heard (full text),
   * notes an unheard booking confirmation, sets the outcome if no tool did, and
   * waits for every write. Later turns are ignored.
   */
  async finish(): Promise<void> {
    if (!this.finished) {
      this.settle("call_ended");
      this.finished = true;
      if (this.booked && this.confirmation !== "full") {
        // The booking stands; staff are told the caller may not know the time.
        this.opts.log.info(
          { callSid: this.opts.callSid, confirmation: this.confirmation ?? "not_spoken" },
          "engine: booking confirmation not fully heard",
        );
        this.writes = this.writes.then(() =>
          noteUnheardConfirmation(this.opts.db, this.opts.callId).catch((err: unknown) => {
            this.opts.log.error(
              { callSid: this.opts.callSid, ...errorFields(err) },
              "engine: failed to note unheard confirmation",
            );
          }),
        );
      }
      const resolve: OutcomeResolver =
        this.opts.resolveOutcome ??
        (async (input) => {
          const outcome = await resolveOutcome(this.opts.db, {
            callId: this.opts.callId,
            ...input,
          });
          this.opts.log.info({ callSid: this.opts.callSid, outcome }, "engine: outcome resolved");
        });
      const endedByAssistant = this.ended;
      this.writes = this.writes.then(() =>
        resolve({ endedByAssistant }).catch((err: unknown) => {
          this.opts.log.error(
            { callSid: this.opts.callSid, ...errorFields(err) },
            "engine: failed to resolve outcome",
          );
        }),
      );
    }
    await this.flush();
  }

  /** How much of the booking confirmation the caller heard: null when nothing was booked. */
  get bookingConfirmation(): SpokenState | "not_spoken" | null {
    if (!this.booked) return null;
    return this.confirmation ?? (this.finished ? "not_spoken" : null);
  }

  private pushReply(text: string, afterTools: string[] | null) {
    if (containsLine(text, firm.closingLine)) this.closingSaid = true;
    this.unsettled.push({ text, afterTools, confirmsBooking: this.confirmationDue });
    this.confirmationDue = false;
  }

  private recordSpoken(r: SpokenReply, state: SpokenState) {
    if (r.afterTools) this.afterToolSpeech.push({ tools: r.afterTools, spoken: state });
    if (r.confirmsBooking) this.confirmation = state;
  }

  private settle(state: "full" | "call_ended") {
    for (const r of this.unsettled) {
      this.writeTurn("assistant", r.text);
      this.recordSpoken(r, state);
    }
    this.unsettled = [];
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

  /** end_call before the closing line: the call goes on and the model is told to say it. */
  private closingLineFirst(): ToolOutcome {
    this.opts.log.warn({ callSid: this.opts.callSid }, "engine: end_call before the closing line");
    return {
      content: JSON.stringify({
        ended: false,
        error: `Say the closing line first, word for word: "${firm.closingLine}" Then call end_call.`,
      }),
      isError: true,
    };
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
      const outcome = await handler(parsed.input, {
        db: this.opts.db,
        callId: this.opts.callId,
        now: this.now,
      });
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
    const write: TurnWriter =
      this.opts.writeTurn ?? ((who, t) => appendTurn(this.opts.db, this.opts.callId, who, t));
    this.writes = this.writes.then(() =>
      write(speaker, text).catch((err: unknown) => {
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
