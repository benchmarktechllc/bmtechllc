import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import type { Db } from "../src/db";
import {
  CallSession,
  containsLine,
  defaultHandlers,
  estimateSpeechMs,
  fillerFor,
  heardOnlyNote,
  splitHeard,
  type EngineLog,
  type ModelClient,
} from "../src/engine";
import { systemPrompt } from "../src/engine/prompt";
import { speakPhones, spokenDigits } from "../src/engine/speech";
import { firm } from "../src/firm.config";

describe("splitHeard", () => {
  const replies = ["Thanks, Robin.", "What's the best email for you?"];

  it("handles text that runs through earlier replies", () => {
    expect(splitHeard(replies, "Thanks, Robin. What's the")).toEqual({
      fullCount: 1,
      partial: "What's the",
    });
    expect(splitHeard(replies, "Thanks, Robin.   What's the best email for you?")).toEqual({
      fullCount: 2,
      partial: null,
    });
  });

  it("handles text that covers only the message being played", () => {
    expect(splitHeard(replies, "What's the best")).toEqual({
      fullCount: 1,
      partial: "What's the best",
    });
  });

  it("stops inside the first reply", () => {
    expect(splitHeard(replies, "Thanks")).toEqual({ fullCount: 0, partial: "Thanks" });
  });

  it("keeps unmatched text as the one thing heard", () => {
    expect(splitHeard(replies, "Thanks, Robert")).toEqual({
      fullCount: 0,
      partial: "Thanks, Robert",
    });
  });

  it("treats empty text as nothing heard", () => {
    expect(splitHeard(replies, "  ")).toEqual({ fullCount: 0, partial: null });
  });
});

describe("fillerFor", () => {
  it("fills only before slow tools, and only when the model said nothing", () => {
    expect(fillerFor(["get_available_slots"], false)).toBe("Let me check the calendar.");
    expect(fillerFor(["book_consultation"], false)).toBe("One moment, please.");
    expect(fillerFor(["book_consultation"], true)).toBeNull();
    expect(fillerFor(["save_intake"], false)).toBe("Okay.");
    expect(fillerFor(["save_intake"], true)).toBeNull();
    expect(fillerFor(["save_intake", "escalate_to_human"], false)).toBeNull();
    expect(fillerFor(["save_intake", "book_consultation"], false)).toBe("One moment, please.");
    expect(fillerFor(["end_call"], false)).toBeNull();
    // Nothing may come before the 911 line in an emergency.
    expect(fillerFor(["escalate_to_human"], false)).toBeNull();
  });
});

describe("containsLine", () => {
  const line = firm.closingLine;
  it("finds the line word for word, ignoring case, punctuation and apostrophe style", () => {
    expect(containsLine(`Thanks, Dana. ${line} Take care.`, line)).toBe(true);
    expect(containsLine(line.replace(".", ";").replace("doesn't", "doesn\u2019t"), line)).toBe(
      true,
    );
    expect(containsLine(line.toUpperCase(), line)).toBe(true);
  });
  it("rejects a paraphrase or a partial line", () => {
    expect(containsLine(line.replace("doesn't", "does not"), line)).toBe(false);
    expect(containsLine(line.split(",")[0]!, line)).toBe(false);
  });
});

describe("estimateSpeechMs", () => {
  it("grows with length and is capped", () => {
    expect(estimateSpeechMs("Thanks.")).toBeLessThan(estimateSpeechMs("Thanks for calling today."));
    expect(estimateSpeechMs("x".repeat(5000))).toBe(15_000);
  });
});

describe("heardOnlyNote", () => {
  it("quotes what was heard", () => {
    expect(heardOnlyNote(" Could you ")).toContain('The caller heard only: "Could you"');
    expect(heardOnlyNote("")).toContain("before hearing any of it");
  });

  it("is explained in the frozen system prompt", () => {
    expect(systemPrompt()).toContain("<caller_interrupted>");
  });
});

// The session's record of what the caller heard, without Postgres.
describe("CallSession speech tracking", () => {
  const log: EngineLog = { info: () => {}, warn: () => {}, error: () => {} };
  const msg = (content: Anthropic.Beta.BetaContentBlock[], stop: Anthropic.Beta.BetaStopReason) =>
    ({
      id: `msg_${randomUUID()}`,
      type: "message",
      role: "assistant",
      model: "fake",
      content,
      stop_reason: stop,
      stop_sequence: null,
      stop_details: null,
      usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0 },
    }) as unknown as Anthropic.Beta.BetaMessage;
  const text = (t: string) =>
    ({ type: "text", text: t, citations: null }) as Anthropic.Beta.BetaContentBlock;
  const tool = (name: string) =>
    ({
      type: "tool_use",
      id: `toolu_${randomUUID()}`,
      name,
      input: {},
    }) as Anthropic.Beta.BetaContentBlock;

  function session(
    script: Anthropic.Beta.BetaMessage[],
    extra: Partial<typeof defaultHandlers> = {},
  ) {
    const turns: [string, string][] = [];
    const resolved: { endedByAssistant: boolean }[] = [];
    const client: ModelClient = {
      stream() {
        const m = script.shift()!;
        const ls: ((d: string) => void)[] = [];
        return {
          on: (_e: "text", l: (d: string) => void) => ls.push(l),
          finalMessage: async () => {
            for (const b of m.content) if (b.type === "text") ls.forEach((l) => l(b.text));
            return m;
          },
        };
      },
    };
    const s = new CallSession({
      db: {} as Db,
      callId: "c1",
      callSid: "CA1",
      callerNumber: null,
      client,
      log,
      handlers: {
        ...defaultHandlers,
        schedule_callback: async () => ({ content: "{}" }),
        ...extra,
      },
      writeTurn: async (who, t) => {
        turns.push([who, t]);
      },
      resolveOutcome: async (input) => {
        resolved.push(input);
      },
    });
    return { s, turns, resolved };
  }

  const confirm = () => [
    msg([tool("schedule_callback")], "tool_use"),
    msg([text("You're set for a callback tomorrow morning.")], "end_turn"),
  ];

  it("marks the reply after a tool as partial when the caller interrupts it", async () => {
    const { s, turns } = session(confirm());
    await s.handleCallerTurn("Tomorrow morning, please.");
    s.interrupted("You're set for a");
    await s.finish();
    expect(s.afterToolSpeech).toEqual([{ tools: ["schedule_callback"], spoken: "partial" }]);
    expect(turns.at(-1)).toEqual(["assistant", "You're set for a"]);
  });

  it("marks it call_ended when the call ends before the caller speaks again", async () => {
    const { s, turns } = session(confirm());
    await s.handleCallerTurn("Tomorrow morning, please.");
    await s.finish();
    expect(s.afterToolSpeech).toEqual([{ tools: ["schedule_callback"], spoken: "call_ended" }]);
    expect(turns.at(-1)).toEqual(["assistant", "You're set for a callback tomorrow morning."]);
  });

  it("marks it none when the caller heard none of it", async () => {
    const { s, turns } = session(confirm());
    await s.handleCallerTurn("Tomorrow morning, please.");
    s.interrupted("");
    await s.finish();
    expect(s.afterToolSpeech).toEqual([{ tools: ["schedule_callback"], spoken: "none" }]);
    expect(turns.filter(([who]) => who === "assistant")).toEqual([]);
  });

  it("refuses end_call until the closing line is said, then ends", async () => {
    const { s, resolved } = session([
      msg([text("Goodbye."), tool("end_call")], "tool_use"),
      msg([text(firm.closingLine), tool("end_call")], "tool_use"),
      msg([tool("end_call")], "tool_use"),
    ]);
    const turn = await s.handleCallerTurn("That's all.");
    expect(turn.toolCalls.map((t) => [t.name, t.isError])).toEqual([
      ["end_call", true],
      ["end_call", true],
      ["end_call", false],
    ]);
    expect(turn.ended).toBe(true);
    const refusal = s.messages[2]!.content as Anthropic.Beta.BetaToolResultBlockParam[];
    expect(refusal[0]!.is_error).toBe(true);
    expect(String(refusal[0]!.content)).toContain(firm.closingLine);
    await s.finish();
    expect(resolved).toEqual([{ endedByAssistant: true }]);
  });

  it("closing-line refusal names the consultation line only after a booking", async () => {
    const refusalText = async (booked: boolean) => {
      const book = tool("book_consultation");
      (book as { input: unknown }).input = { start: "2026-12-14T15:00:00Z" };
      const { s } = session(
        [
          ...(booked ? [msg([book], "tool_use")] : []),
          msg([text("Okay.")], "end_turn"),
          msg([text("Goodbye."), tool("end_call")], "tool_use"),
          msg([text("Bye.")], "end_turn"),
        ],
        { book_consultation: async () => ({ content: "{}", booked: true }) },
      );
      await s.handleCallerTurn("Book it.");
      await s.handleCallerTurn("That's all.");
      const results = s.messages
        .filter((m) => m.role === "user" && Array.isArray(m.content))
        .flatMap((m) => m.content as Anthropic.Beta.BetaToolResultBlockParam[])
        .filter((b) => b.type === "tool_result" && b.is_error);
      return String(results[0]?.content ?? "");
    };
    const without = await refusalText(false);
    expect(without).toContain(firm.closingLine);
    expect(without).not.toContain(firm.closingConsultationLine);
    expect(await refusalText(true)).toContain(firm.closingConsultationLine);
  });

  it("accepts a closing line said in an earlier turn, and resolves a hang-up as not ended by us", async () => {
    const early = session([
      msg([text(`Thanks. ${firm.closingLine} Anything else?`)], "end_turn"),
      msg([text("Take care."), tool("end_call")], "tool_use"),
    ]);
    await early.s.handleCallerTurn("Thanks.");
    expect((await early.s.handleCallerTurn("No, bye.")).ended).toBe(true);

    const hangUp = session([msg([text("Could I get your name?")], "end_turn")]);
    await hangUp.s.handleCallerTurn("Hi.");
    await hangUp.s.finish();
    await hangUp.s.finish();
    expect(hangUp.resolved).toEqual([{ endedByAssistant: false }]);
  });
});

describe("narration guard", () => {
  it("flags narration and passes normal speech", async () => {
    const { isNarration } = await import("../src/engine/speech");
    for (const bad of [
      "The caller asked to speak to a person, so I'll flag this as urgent.",
      "I'll call save_intake now.",
      "Let me use the escalate_to_human tool.",
      "<call_context>x</call_context>",
      "I will escalate this.",
      "Yes, could cover either version.",
      "The email is still unconfirmed, so I'll come back to it.",
      "No to the email could mean it's wrong.",
      "I'll schedule it for the next open day.",
    ])
      expect(isNarration(bad), bad).toBe(true);
    for (const ok of [
      "Someone from the office will call you back.",
      "I'll note that down.",
      "Can you hear me on this line?",
      "What's the best number to call you back on?",
      "You're booked for Monday.",
      "Someone from the office will call you back shortly.",
    ])
      expect(isNarration(ok), ok).toBe(false);
  });

  it("releases text per sentence and holds the unfinished one", async () => {
    const { SentenceGuard } = await import("../src/engine/speech");
    const g = new SentenceGuard();
    expect(g.push("Hello the")).toEqual([]);
    expect(g.push("re. How are")).toEqual(["Hello there. "]);
    expect(g.push(" you? Fine")).toEqual(["How are you? "]);
    expect(g.flush()).toEqual(["Fine"]);
  });
});

describe("speakPhones", () => {
  const id = "+15550100123";
  const spoken = "five five five, zero one zero, zero one two three";

  it("spells a dashed number digit by digit in 3-3-4 groups", () => {
    expect(speakPhones("Is it 555-010-0123?", null)).toBe(`Is it ${spoken}?`);
  });

  it("handles parentheses, spaces, dots and a country code", () => {
    expect(speakPhones("(555) 010 0123.", null)).toBe(`${spoken}.`);
    expect(speakPhones("555.010.0123", null)).toBe(spoken);
    expect(speakPhones("+1 555 010 0123", null)).toBe(`one, ${spoken}`);
    expect(speakPhones("+15550100123", null)).toBe(`one, ${spoken}`);
  });

  it("regroups digit words and mixed digits", () => {
    expect(speakPhones("five five five zero one zero zero one two three", null)).toBe(spoken);
    expect(speakPhones("5 5 5, zero one 0, 0123", null)).toBe(spoken);
  });

  it("turns 'ending in' or 'last four' into the whole caller ID", () => {
    expect(speakPhones("Is that the number ending in 0-1-2-3?", id)).toBe(
      `Is that the number ${spoken}?`,
    );
    expect(speakPhones("The last four are 0123.", id)).toBe(`The ${spoken}.`);
  });

  it("leaves 'ending in' alone when it doesn't match or no caller ID is known", () => {
    expect(speakPhones("ending in 9999", id)).toBe("ending in 9999");
    expect(speakPhones("ending in 0123", null)).toBe("ending in 0123");
  });

  it("reads a stated number in full when the caller ID is blocked", () => {
    expect(speakPhones("So that's 555-010-0188, correct?", null)).toBe(
      "So that's five five five, zero one zero, zero one eight eight, correct?",
    );
  });

  it("leaves times, dates, money and counts untouched", () => {
    for (const s of [
      "December 14th at 9:30.",
      "How about 2.30pm on 12/14/2026?",
      "It takes 30 minutes.",
      "The fee is $1,500 for 2 hours.",
      "That's one or two days, maybe three.",
      "Nine thirty on Thursday, December 17.",
    ])
      expect(speakPhones(s, id)).toBe(s);
  });

  it("is stable when applied twice", () => {
    const once = speakPhones("Call 555-010-0123", null);
    expect(speakPhones(once, null)).toBe(once);
  });
});

describe("spokenDigits", () => {
  it("speaks US caller IDs as 3-3-4 and others in threes", () => {
    expect(spokenDigits("+15550100123")).toBe("five five five, zero one zero, zero one two three");
    expect(spokenDigits("+442071234567")).toBe(
      "four four two, zero seven one, two three four, five six seven",
    );
  });
});
