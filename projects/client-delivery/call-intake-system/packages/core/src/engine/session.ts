import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "../db";
import { noteUnheardConfirmation } from "../db/booking";
import { appendTurn } from "../db/intake";
import { recordFailure, resolveOutcome } from "../db/outcomes";
import { appendFallbackTask } from "../fallback-file";
import { firm } from "../firm.config";
import { greeting } from "../greeting";
import { normalizeCallerId } from "../phone";
import { callContext, continuedNote, heardOnlyNote, resumeNote, systemPrompt } from "./prompt";
import { containsLine, SentenceGuard, speakPhones, splitHeard } from "./speech";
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
  thinking: Anthropic.Beta.BetaThinkingConfigParam;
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
 * not "between_tools") at low effort. Not used live (DECISIONS.md). Haiku 5.5
 * has no server-side refusal fallback: with `fallbacks: "default"` a decline
 * stays a refusal and takes the failure fallback.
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

/** Request body of `client.beta.messages.stream()` (the SDK doesn't export a name for it). */
export type StreamParams = Parameters<Anthropic["beta"]["messages"]["stream"]>[0];

/** What the engine needs from a message stream; the SDK's BetaMessageStream fits. */
export interface StreamLike {
  on(event: "text", listener: (delta: string) => void): unknown;
  /** Calls `listener` when a text content block has finished (optional; fakes may omit it). */
  onTextBlockEnd?(listener: () => void): void;
  finalMessage(): Promise<Anthropic.Beta.BetaMessage>;
}

export interface ModelClient {
  stream(params: StreamParams, options?: { signal?: AbortSignal }): StreamLike;
}

export function anthropicClient(client = new Anthropic()): ModelClient {
  return {
    stream: (params, options) => {
      const stream = client.beta.messages.stream(params, options);
      return {
        on: (event, listener) => stream.on(event, listener),
        finalMessage: () => stream.finalMessage(),
        // The SDK emits "contentBlock" with each finished block (on content_block_stop).
        onTextBlockEnd: (listener) =>
          void stream.on("contentBlock", (block) => {
            if (block.type === "text") listener();
          }),
      };
    },
  };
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
  stopReason: Anthropic.Beta.BetaStopReason | null;
  usage: Anthropic.Beta.BetaUsage;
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
  /** Set when the turn ended in the failure fallback; the fallback line was its last reply. */
  failed: FailureReason | null;
}

/**
 * Why the failure fallback ran (SPEC.md Caller loop step 6). Each one speaks
 * the fallback line, ends the call, and leaves outcome failed (unless a higher
 * outcome stands) with an urgent follow-up task.
 */
export type FailureReason =
  | "model_error"
  | "model_timeout"
  | "refusal"
  | "tool_error"
  | "transcript_write"
  | "turn_limit"
  | "silence";

/** Stores the failure's outcome and urgent task. The default writes the database. */
export type FailureRecorder = (reason: FailureReason) => Promise<unknown>;

/** A model request that ran past its deadline. */
export class ModelTimeoutError extends Error {
  override name = "ModelTimeoutError";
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
  /** The caller was still talking when the previous turn was cut off after it had spoken. */
  continued?: boolean;
  /**
   * Answer the caller's last message again: the previous reply was cut off before
   * the caller could hear any of it, and no new caller line came. Adds no caller turn.
   */
  resume?: boolean;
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
  /** Deadline for one model request, retries included. Past it, the failure fallback runs. */
  requestTimeoutMs?: number;
  /** Replaces the database write of a failure's outcome and task (tests). */
  recordFailure?: FailureRecorder;
  /** Where the failure task goes when the database can't take it. */
  fallbackFile?: string;
}

interface SpokenReply {
  text: string;
  /** Tools whose result this reply followed, if any. */
  afterTools: string[] | null;
  /** The first reply after a successful booking: the spoken confirmation. */
  confirmsBooking: boolean;
}

/** Server-side refusal fallback (DECISIONS.md "Refusal handling"). */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Default deadline for one model request (retries included). */
const REQUEST_TIMEOUT_MS = 10_000;

/** Blocks that a declined model wrote before a fallback and that must not be echoed back. */
const DROP_BEFORE_FALLBACK = new Set([
  "thinking",
  "redacted_thinking",
  "tool_use",
  "server_tool_use",
]);

/**
 * The assistant content to append to the history. After a mid-output
 * fallback, the API wants the declined model's thinking and tool calls before
 * the last `fallback` block left out (its text stays, and the block stays where
 * it was). Those tool calls are never run either. Without a fallback block
 * the content is kept as is.
 */
export function echoContent(
  content: Anthropic.Beta.BetaContentBlock[],
): Anthropic.Beta.BetaContentBlock[] {
  const boundary = content.findLastIndex((b) => b.type === "fallback");
  if (boundary === -1) return content;
  return content.filter((b, i) => i >= boundary || !DROP_BEFORE_FALLBACK.has(b.type));
}

/** Whether a reply ends by asking the caller something. */
export function askedQuestion(reply: string): boolean {
  return /\?["'\u201d\u2019)\s]*$/.test(reply);
}

/** Only quiet tools (save_intake), all of which succeeded: nothing to tell the model before the caller answers. */
function quietAndOk(
  uses: Anthropic.Beta.BetaToolUseBlock[],
  results: Anthropic.Beta.BetaToolResultBlockParam[],
): boolean {
  return uses.every((u) => u.name === "save_intake") && results.every((r) => !r.is_error);
}

const SYSTEM: Anthropic.Beta.BetaTextBlockParam[] = [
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
  readonly messages: Anthropic.Beta.BetaMessageParam[] = [];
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
  /** What the last aborted turn had already spoken (for the `continued` note). */
  private abortedSpoken = "";
  private finished = false;
  /** A booking committed on this call. */
  private booked = false;
  /** Set when a booking committed and no reply has followed it yet. */
  private confirmationDue = false;
  /** How much of the booking confirmation the caller heard, once known. */
  private confirmation: SpokenState | null = null;
  /** A reply so far contained the closing line; end_call is refused until then. */
  private closingSaid = false;
  /** A booking, callback or escalation succeeded on this call. */
  private arranged = false;
  /** end_call was already refused once because nothing was arranged. */
  private nothingArrangedWarned = false;
  /** Why the failure fallback ran on this call, if it did. */
  private failureReason: FailureReason | null = null;
  /** A transcript write failed; the fallback runs at the caller's next turn. */
  private pendingFailure: FailureReason | null = null;
  /** The caller objected to transcription: turns are no longer written. */
  private transcriptOff = false;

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
      failed: null,
    };
    if (this.ended || this.finished) return result;

    // The caller spoke after our last replies without interrupting: they heard them.
    this.settle("full");
    if (!hooks.resume) this.writeTurn("caller", text);
    if (this.pendingFailure) return this.failTurn(result, hooks, this.pendingFailure);
    const content: Anthropic.Beta.BetaTextBlockParam[] = [];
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
    if (hooks.continued) content.push({ type: "text", text: continuedNote(this.abortedSpoken) });
    this.abortedSpoken = "";
    content.push({ type: "text", text: hooks.resume ? resumeNote() : text });
    this.messages.push({ role: "user", content });

    const maxRequests = this.opts.maxRequestsPerTurn ?? 8;
    let afterTools: string[] | null = null;
    // The last response asked a question and ran only save_intake: the follow-up
    // is buffered, and dropped if it asks again (see below).
    let bufferFollowUp = false;
    for (let i = 0; i < maxRequests; i++) {
      if (hooks.signal?.aborted) {
        result.interrupted = true;
        return result;
      }
      // Only what passed the sentence guard (and, when buffering, the question check) is spoken.
      let spoken = "";
      const buffering = bufferFollowUp;
      const guard = new SentenceGuard();
      const callerId = normalizeCallerId(this.opts.callerNumber);
      const speak = (sentences: string[]) => {
        for (const raw of sentences) {
          const sentence = speakPhones(raw, callerId);
          spoken += sentence;
          if (!buffering) hooks.onText?.(sentence);
        }
      };
      let response: Awaited<ReturnType<CallSession["request"]>>;
      try {
        response = await this.request({
          ...hooks,
          onText: (delta) => speak(guard.push(delta)),
          // The text is complete: speak the tail now, not after the tool input has streamed.
          onTextBlockEnd: () => speak(guard.flush()),
        });
      } catch (err) {
        // Cut off mid-stream. The partial response never enters the history;
        // whatever was already streamed may have been heard.
        if (!buffering && spoken.trim()) this.pushReply(spoken.trim(), afterTools);
        if (hooks.signal?.aborted) {
          this.opts.log.info({ callSid: this.opts.callSid }, "engine: response aborted");
          // What was already spoken never entered the history: append it, so the
          // model knows what it said. The last message is a user turn here.
          if (!buffering && spoken.trim()) {
            this.messages.push({
              role: "assistant",
              content: [{ type: "text", text: spoken.trim() }],
            });
            this.abortedSpoken = spoken.trim();
          }
          result.interrupted = true;
          return result;
        }
        const reason = err instanceof ModelTimeoutError ? "model_timeout" : "model_error";
        this.opts.log.error(
          { callSid: this.opts.callSid, ...errorFields(err) },
          `engine: ${reason}`,
        );
        return this.failTurn(result, hooks, reason);
      }
      const { message, stats } = response;
      result.requests.push(stats);
      // Only text blocks are ever spoken (never thinking or fallback blocks).
      const blockText = message.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");
      if (!guard.seen) speak(guard.push(blockText));
      speak(guard.flush());
      if (buffering) {
        // A follow-up that asks again would repeat the question already asked.
        // A follow-up that asks nothing is dropped too: it is where stray statements come from.
        spoken = "";
      }
      hooks.onResponseEnd?.();

      if (message.stop_reason === "refusal") {
        // The server-side fallback already had its try (or this category isn't
        // retried). Whatever streamed before the decline may have been heard.
        this.opts.log.warn(
          { callSid: this.opts.callSid, category: message.stop_details?.category ?? null },
          "engine: model refused",
        );
        if (!buffering && spoken.trim()) this.pushReply(spoken.trim(), afterTools);
        result.refused = true;
        return this.failTurn(result, hooks, "refusal");
      }

      const content = echoContent(message.content);
      this.messages.push({ role: "assistant", content });
      const reply = spoken.trim();
      if (reply) {
        result.replies.push(reply);
        this.pushReply(reply, afterTools);
        afterTools = null;
      }

      const toolUses = content.filter(
        (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use",
      );
      if (toolUses.length === 0) return result;
      hooks.onBeforeTools?.(
        toolUses.map((u) => u.name),
        reply.length > 0,
      );

      const toolResults: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const use of toolUses) {
        const outcome =
          message.stop_reason === "max_tokens"
            ? { content: "Tool input was cut off. Try again.", isError: true }
            : use.name === "end_call" && !this.closingSaid
              ? this.closingLineFirst()
              : use.name === "end_call" && !this.arranged && !this.nothingArrangedWarned
                ? this.nothingArrangedYet()
                : await this.runTool(use);
        if (
          !outcome.isError &&
          ["book_consultation", "schedule_callback", "escalate_to_human"].includes(use.name)
        ) {
          this.arranged = true;
        }
        const record = { name: use.name, input: use.input, isError: !!outcome.isError };
        this.toolCalls.push(record);
        result.toolCalls.push(record);
        // The handler threw (a database or system error): the call can't go on safely.
        if ("threw" in outcome && outcome.threw) return this.failTurn(result, hooks, "tool_error");
        if ("endCall" in outcome && outcome.endCall) this.ended = true;
        if ("transcriptOff" in outcome && outcome.transcriptOff) this.transcriptOff = true;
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
      bufferFollowUp = askedQuestion(reply) && quietAndOk(toolUses, toolResults);
      this.messages.push({ role: "user", content: toolResults });
      afterTools = [...(afterTools ?? []), ...toolUses.map((u) => u.name)];

      if (this.ended) {
        result.ended = true;
        return result;
      }
    }
    this.opts.log.error({ callSid: this.opts.callSid }, "engine: too many requests in one turn");
    return this.failTurn(result, hooks, "turn_limit");
  }

  /**
   * Runs the failure fallback outside a turn (the phone uses it after a long
   * silence). Returns the line to speak, or null when the call has already
   * ended. The call is over afterwards; the caller turns that follow are ignored.
   */
  fail(reason: FailureReason): string | null {
    if (this.ended || this.finished) return null;
    this.failureReason = reason;
    this.ended = true;
    const line = firm.fallbackLine;
    this.pushReply(line, null);
    this.opts.log.error({ callSid: this.opts.callSid, reason }, "engine: failure fallback");
    this.writes = this.writes.then(() => this.storeFailure(reason));
    return line;
  }

  /** Why the failure fallback ran on this call, or null. */
  get failure(): FailureReason | null {
    return this.failureReason;
  }

  /** Speaks the fallback line through the turn's hooks and ends the turn. */
  private failTurn(result: TurnResult, hooks: TurnHooks, reason: FailureReason): TurnResult {
    const line = this.fail(reason);
    if (line) {
      // Close any partial reply first, so the line is its own message.
      hooks.onResponseEnd?.();
      hooks.onText?.(line);
      hooks.onResponseEnd?.();
      result.replies.push(line);
    }
    result.failed = reason;
    result.ended = true;
    return result;
  }

  /** Outcome failed and the urgent task, or the fallback file when the database can't take it. */
  private async storeFailure(reason: FailureReason): Promise<void> {
    const record: FailureRecorder =
      this.opts.recordFailure ?? (() => recordFailure(this.opts.db, this.opts.callId));
    try {
      await record(reason);
      return;
    } catch (err) {
      this.opts.log.error(
        { callSid: this.opts.callSid, reason, ...errorFields(err) },
        "engine: failed to store failure task",
      );
    }
    const file = this.opts.fallbackFile ?? "data/fallback-tasks.jsonl";
    try {
      await appendFallbackTask(file, {
        at: new Date().toISOString(),
        callSid: this.opts.callSid,
        callId: this.opts.callId,
        type: "follow_up",
        urgent: true,
        reason,
      });
      this.opts.log.error(
        { callSid: this.opts.callSid, reason, file },
        "engine: failure task written to fallback file",
      );
    } catch (err) {
      this.opts.log.error(
        { callSid: this.opts.callSid, reason, file, ...errorFields(err) },
        "engine: fallback file write failed",
      );
    }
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
      // A transcript write failed and the caller hung up before the fallback could play.
      if (this.pendingFailure && !this.failureReason) {
        this.failureReason = this.pendingFailure;
        const reason = this.pendingFailure;
        this.writes = this.writes.then(() => this.storeFailure(reason));
      }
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

  private async request(hooks: {
    onText?: (delta: string) => void;
    onTextBlockEnd?: () => void;
    signal?: AbortSignal;
  }) {
    const started = performance.now();
    let firstTextMs: number | null = null;
    // Our own deadline on top of the caller's abort: the SDK's default timeout is minutes.
    const ctrl = new AbortController();
    const forward = () => ctrl.abort();
    if (hooks.signal?.aborted) ctrl.abort();
    hooks.signal?.addEventListener("abort", forward);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, this.opts.requestTimeoutMs ?? REQUEST_TIMEOUT_MS);

    let message: Anthropic.Beta.BetaMessage;
    try {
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
          // On a policy decline the API retries on the model's default fallback
          // (Sonnet 5 for Sonnet 5.5, thinking off) in the same call.
          betas: [FALLBACK_BETA],
          fallbacks: "default",
        },
        { signal: ctrl.signal },
      );
      stream.on("text", (delta) => {
        if (firstTextMs === null) firstTextMs = performance.now() - started;
        hooks.onText?.(delta);
      });
      // Fakes may not offer this; the flush after finalMessage() covers them.
      stream.onTextBlockEnd?.(() => hooks.onTextBlockEnd?.());
      message = await stream.finalMessage();
    } catch (err) {
      if (timedOut && !hooks.signal?.aborted)
        throw new ModelTimeoutError("model request timed out");
      throw err;
    } finally {
      clearTimeout(timer);
      hooks.signal?.removeEventListener("abort", forward);
    }

    const stats: RequestStats = {
      firstTextMs,
      totalMs: performance.now() - started,
      stopReason: message.stop_reason,
      usage: message.usage,
    };
    const fallbackServed = (message.usage.iterations ?? []).some(
      (it) => it.type === "fallback_message",
    );
    this.opts.log.info(
      {
        callSid: this.opts.callSid,
        model: message.model,
        fallbackServed,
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
        error: `Say the closing line first, word for word: "${
          this.booked ? `${firm.closingLine} ${firm.closingConsultationLine}` : firm.closingLine
        }" Then call end_call.`,
      }),
      isError: true,
    };
  }

  /**
   * The first end_call on a call with no booking, callback or escalation is
   * refused once, so a callback the caller asked for is never dropped. A second
   * end_call goes through, so true information-only calls still end.
   */
  private nothingArrangedYet(): ToolOutcome {
    this.nothingArrangedWarned = true;
    this.opts.log.warn({ callSid: this.opts.callSid }, "engine: end_call with nothing arranged");
    return {
      content: JSON.stringify({
        ended: false,
        error:
          "Nothing has been arranged on this call. Check whether the caller asked for a callback or a consultation (at any point, even in passing) and arrange it first with what you have: next open day, anytime only if they gave no window (re-read the whole conversation: a stated morning or afternoon counts, even if it came in a line that was cut off), an attorney unless they asked for staff. Then confirm it aloud. If they really asked for nothing, call end_call again.",
      }),
      isError: true,
    };
  }

  private async runTool(use: Anthropic.Beta.BetaToolUseBlock) {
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
      // The caller turn ends in the failure fallback (see handleCallerTurn).
      this.opts.log.error(
        { callSid: this.opts.callSid, tool: parsed.name, ...errorFields(err) },
        "engine: tool failed",
      );
      return {
        content: JSON.stringify({ error: "The system had a problem." }),
        isError: true,
        threw: true,
      };
    }
  }

  /** Queues a transcript write so turns land in order without blocking the model request. */
  private writeTurn(speaker: "caller" | "assistant", text: string) {
    const write: TurnWriter =
      this.opts.writeTurn ?? ((who, t) => appendTurn(this.opts.db, this.opts.callId, who, t));
    // Checked when the write runs, so writes queued before an objection are dropped too.
    // (The database refuses them anyway once consent is off; this also covers other writers.)
    this.writes = this.writes.then(() =>
      this.transcriptOff
        ? undefined
        : write(speaker, text).catch((err: unknown) => {
            // The fallback line plays at the caller's next turn (or a task is stored at hang-up).
            if (!this.failureReason) this.pendingFailure ??= "transcript_write";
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
