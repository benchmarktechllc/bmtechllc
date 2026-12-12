/**
 * Helpers for speaking engine output on the phone. Pure functions, no I/O.
 */

import { toolSchemas } from "./tools";

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const key = (s: string) => norm(s).toLowerCase();

/**
 * Splits the replies sent since the caller last spoke into what the caller
 * heard, given Twilio's `utteranceUntilInterrupt`.
 *
 * Twilio doesn't document whether that text covers everything spoken since the
 * last prompt or only the message being played, so both are handled:
 * - it runs through earlier replies and stops inside (or at the end of) one, or
 * - it is the start of one reply, and the replies before that were heard in full.
 * If it matches neither (TTS may normalize text), it is stored as the one
 * thing heard, so the stored turn still equals what Twilio reported.
 *
 * Returns how many replies were heard in full and the heard part of the next
 * one (null when nothing of it was heard).
 */
export function splitHeard(
  replies: string[],
  heard: string,
): { fullCount: number; partial: string | null } {
  const h = norm(heard);
  if (!h) return { fullCount: 0, partial: null };

  // Cumulative form.
  let rest = h;
  for (let i = 0; i < replies.length; i++) {
    const r = norm(replies[i]!);
    if (!r) continue;
    const restKey = rest.toLowerCase();
    const rKey = r.toLowerCase();
    if (restKey === rKey) return { fullCount: i + 1, partial: null };
    if (restKey.startsWith(rKey + " ")) {
      rest = rest.slice(r.length).trim();
      continue;
    }
    if (rKey.startsWith(restKey)) return { fullCount: i, partial: rest };
    break;
  }

  // Current-message form: the latest reply that starts with the heard text.
  for (let i = replies.length - 1; i >= 0; i--) {
    const rKey = key(replies[i]!);
    if (rKey === h.toLowerCase()) return { fullCount: i + 1, partial: null };
    if (rKey.startsWith(h.toLowerCase())) return { fullCount: i, partial: h };
  }

  return { fullCount: 0, partial: h };
}

/**
 * Tools the caller waits on with nothing said, so a short filler goes first.
 * Not escalate_to_human: in an emergency the 911 line must be the first thing
 * the caller hears, and the escalation is one quick write.
 */
const SLOW_TOOLS = new Set(["get_available_slots", "book_consultation", "schedule_callback"]);

/**
 * A filler line to speak before running `tools`, or null. Only when the model
 * said nothing in that response, and only for tools the caller would notice
 * waiting on (save_intake alone, with no text, gets a bare "Okay.").
 */
export function fillerFor(tools: string[], spokeText: boolean): string | null {
  if (spokeText) return null;
  // A text-less save_intake means a second model request before any audio.
  if (tools.length > 0 && tools.every((t) => t === "save_intake")) return "Okay.";
  if (tools.some((t) => t === "get_available_slots")) return "Let me check the calendar.";
  if (tools.some((t) => SLOW_TOOLS.has(t))) return "One moment, please.";
  return null;
}

/**
 * A rough time to speak `text` aloud: about 15 characters a second plus a
 * margin. Used to let the closing line finish before the call is ended, since
 * Twilio sends no "finished speaking" event by default. Capped at 15 s.
 */
export function estimateSpeechMs(text: string): number {
  return Math.min(15_000, 800 + Math.round(norm(text).length * 70));
}

/** Words only: lower case, punctuation and apostrophes dropped, single spaces. */
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Whether `text` contains `line` word for word (punctuation and case aside). */
export function containsLine(text: string, line: string): boolean {
  return ` ${words(text)} `.includes(` ${words(line)} `);
}

/**
 * Tool names and the other words that mark text as the model's own narration
 * (about the caller, a tool, or what it is about to do) rather than speech.
 * Kept tight: "I'll note that down" and "Someone will call you back" pass.
 */
const NARRATION = [
  new RegExp(`\\b(?:${Object.keys(toolSchemas).join("|")})\\b`, "i"),
  /\b(?:tool|function)s?\b/i,
  /\b(?:the|this|a) caller\b/i,
  /\bcaller(?:['\u2019]s| (?:asked|said|wants|wanted|is|has|needs|seems|mentioned))\b/i,
  /<\/?[a-z_][^>]*>/i,
  /call_context/i,
  /\b(?:flag|mark)(?:ing)? (?:this|it|that)(?: call)?(?: as)? urgent\b/i,
  /\bI(?:['\u2019]ll| will| am going to|['\u2019]m going to) (?:flag|escalate)\b/i,
  /\blet me (?:use|invoke)\b/i,
  /\bcould (?:mean|cover)\b/i,
  /\bis still unconfirmed\b/i,
  /\bso I(?:['\u2019]ll| will) (?:book|schedule|come back)\b/i,
  /\bI(?:['\u2019]ll| will) (?:schedule|book) (?:it|that)\b/i,
];

/** Whether a sentence is the model's narration and must never be spoken. */
export function isNarration(sentence: string): boolean {
  return NARRATION.some((re) => re.test(sentence));
}

/**
 * Holds streamed text until a sentence ends (". ", "? ", "! " or a line break)
 * and passes on only the sentences that are not narration. No model round
 * trip: the added delay is the time to the first sentence end.
 */
export class SentenceGuard {
  private buf = "";

  /** Whether any text has been pushed. */
  seen = false;

  /** Adds streamed text; returns the sentences now complete that may be spoken. */
  push(delta: string): string[] {
    this.seen = true;
    this.buf += delta;
    const out: string[] = [];
    const re = /[.!?]["'\u201d\u2019)]*\s+|\n\s*/g;
    let start = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.buf))) {
      const end = m.index + m[0].length;
      out.push(this.buf.slice(start, end));
      start = end;
    }
    this.buf = this.buf.slice(start);
    return out.filter((x) => x.trim() && !isNarration(x));
  }

  /** The end of the response: the last sentence, if it may be spoken. */
  flush(): string[] {
    const rest = this.buf;
    this.buf = "";
    return rest.trim() && !isNarration(rest) ? [rest] : [];
  }
}

const DIGIT_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];
const spellDigits = (d: string) => [...d].map((c) => DIGIT_WORDS[Number(c)]).join(" ");

/** A caller ID as spoken digit groups: US numbers as 3-3-4, others in threes (last group 3 or 4). */
export function spokenDigits(callerId: string): string {
  const us = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(callerId);
  if (us) return [us[1], us[2], us[3]].map((g) => spellDigits(g!)).join(", ");
  const digits = callerId.replace(/\D/g, "");
  const groups: string[] = [];
  let i = 0;
  while (digits.length - i > 4) {
    groups.push(digits.slice(i, i + 3));
    i += 3;
  }
  groups.push(digits.slice(i));
  return groups.map(spellDigits).join(", ");
}

const WORD_TO_DIGIT = new Map(DIGIT_WORDS.map((w, i) => [w, String(i)]));
const UNIT = "\\d|zero|one|two|three|four|five|six|seven|eight|nine";
/** A run of digits and digit words with phone separators between them. */
const RUN = `[+(]?\\s*(?:${UNIT})(?:[\\s\\-.(),]*(?:${UNIT}))*`;
const RUN_RE = new RegExp(`(?<![\\w$:.])${RUN}(?![\\w])`, "gi");
const ENDING_RE = new RegExp(
  `\\b(?:ending in|ends in|last four(?: digits)?(?: (?:are|is))?)[\\s:,-]*((?:${UNIT})(?:[\\s\\-.,]*(?:${UNIT})){3})(?![\\w])`,
  "gi",
);

const toDigits = (run: string) =>
  run
    .toLowerCase()
    .match(new RegExp(UNIT, "g"))!
    .map((u) => WORD_TO_DIGIT.get(u) ?? u)
    .join("");

/**
 * Rewrites phone numbers in a spoken sentence to single digit words in 3-3-4
 * groups ("eight six five, eight seven four, four three two two"), so the
 * voice never says "eight hundred sixty-five" and the stored transcript equals
 * what was spoken. "Ending in 4322" becomes the whole caller ID when it is
 * known and ends that way. Times, dates, money and counts are left alone (only
 * runs of 10 digits, or 11 starting with 1, change).
 */
export function speakPhones(sentence: string, callerId: string | null = null): string {
  const id = callerId ? callerId.replace(/\D/g, "") : "";
  let out = sentence;
  if (id.length >= 10) {
    out = out.replace(ENDING_RE, (m, tail: string) =>
      toDigits(tail) === id.slice(-4) ? spokenDigits(callerId!) : m,
    );
  }
  return out.replace(RUN_RE, (run) => {
    let d = toDigits(run);
    let prefix = "";
    if (d.length === 11 && d.startsWith("1")) {
      prefix = "one, ";
      d = d.slice(1);
    } else if (d.length !== 10) return run;
    return `${prefix}${spellDigits(d.slice(0, 3))}, ${spellDigits(d.slice(3, 6))}, ${spellDigits(d.slice(6))}`;
  });
}
