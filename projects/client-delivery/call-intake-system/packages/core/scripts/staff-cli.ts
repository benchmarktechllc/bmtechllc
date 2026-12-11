/**
 * Helpers for the staff:add, staff:list and staff:remove scripts: argument
 * parsing and the password prompt. The password is never an argument (it would
 * show in `ps` and shell history): it is typed at a hidden prompt, or piped on
 * stdin.
 */
import { parseArgs } from "node:util";
import type { Readable, Writable } from "node:stream";

export interface StaffArgs {
  email?: string;
  name?: string;
  resetPassword?: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseStaffArgs(command: "add" | "list" | "remove", argv: string[]): StaffArgs {
  // Refuse anything that looks like a password flag, with or without a value.
  if (argv.some((a) => /^--?p(ass|w|asswd|assword)?(=|$)/i.test(a))) {
    throw new Error(
      "Passwords are never taken from the command line. Type it at the prompt, or pipe it on stdin.",
    );
  }
  let values: { email?: string; name?: string; "reset-password"?: boolean };
  try {
    values = parseArgs({
      args: argv,
      options: {
        email: { type: "string" },
        name: { type: "string" },
        "reset-password": { type: "boolean" },
      },
      strict: true,
    }).values;
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : String(err), { cause: err });
  }
  if (command === "list") return {};
  const email = values.email?.trim().toLowerCase();
  if (!email) throw new Error("--email is required.");
  if (!EMAIL.test(email)) throw new Error(`"${email}" is not a valid email address.`);
  if (command === "remove") return { email };
  const name = values.name?.trim();
  if (!name) throw new Error('--name "First Last" is required.');
  return { email, name, resetPassword: values["reset-password"] ?? false };
}

interface TtyInput extends Readable {
  isTTY?: boolean;
  setRawMode?: (raw: boolean) => unknown;
}

/**
 * Reads a password. On a terminal: a hidden prompt (nothing echoed), asked
 * twice when `confirm` is set. Otherwise: the first line of stdin.
 */
export function readPassword(opts: {
  input?: TtyInput;
  output?: Writable;
  prompt: string;
  confirm: boolean;
}): Promise<string> {
  const input: TtyInput = opts.input ?? process.stdin;
  const output = opts.output ?? process.stderr;
  const tty = !!input.isTTY && typeof input.setRawMode === "function";
  const wanted = tty && opts.confirm ? 2 : 1;
  const prompts = [opts.prompt, "Repeat the password: "];

  return new Promise((resolve, reject) => {
    const lines: string[] = [];
    let current = "";
    let finished = false;
    const finish = (err: Error | null, value?: string) => {
      if (finished) return;
      finished = true;
      input.removeListener("data", onData);
      input.removeListener("end", onEnd);
      input.removeListener("error", onError);
      if (tty) input.setRawMode!(false);
      input.pause();
      if (err) reject(err);
      else resolve(value!);
    };
    const prompt = () => {
      if (tty) output.write(prompts[lines.length]!);
    };
    const endLine = () => {
      if (tty) output.write("\n");
      lines.push(current);
      current = "";
      if (lines.length < wanted) return prompt();
      if (lines[0] === "") return finish(new Error("No password entered."));
      if (lines.some((l) => l !== lines[0])) return finish(new Error("The passwords don't match."));
      finish(null, lines[0]);
    };
    function onData(chunk: Buffer | string) {
      for (const ch of chunk.toString("utf8")) {
        if (finished) return;
        if (ch === "\u0003") return finish(new Error("Cancelled."));
        if (ch === "\r" || ch === "\n") {
          endLine();
        } else if (ch === "\u007f" || ch === "\b") current = current.slice(0, -1);
        else if (ch >= " ") current += ch;
      }
    }
    function onEnd() {
      if (!finished && !tty && current !== "") endLine();
      else finish(new Error("No password entered."));
    }
    function onError(err: Error) {
      finish(err);
    }
    if (tty) input.setRawMode!(true);
    prompt();
    input.on("data", onData);
    input.on("end", onEnd);
    input.on("error", onError);
    input.resume();
  });
}
