import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter((p): p is string => !!p);

export const chromePath = CANDIDATES.find((p) => existsSync(p));

interface CdpMessage {
  id?: number;
  result?: { result?: { value?: unknown }; [k: string]: unknown };
  error?: { message: string };
}

/** A tiny Chrome DevTools Protocol client: enough to load a page, run JS and press keys. */
export class HeadlessChrome {
  private proc!: ChildProcess;
  private ws!: WebSocket;
  private dir = "";
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (v: CdpMessage) => void; reject: (e: Error) => void }
  >();

  async launch(): Promise<void> {
    this.dir = mkdtempSync(join(tmpdir(), "chrome-test-"));
    this.proc = spawn(
      chromePath!,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--remote-debugging-port=0",
        `--user-data-dir=${this.dir}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    const portFile = join(this.dir, "DevToolsActivePort");
    let port = "";
    for (let i = 0; i < 100 && !port; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (existsSync(portFile)) port = readFileSync(portFile, "utf8").split("\n")[0]!.trim();
    }
    if (!port) throw new Error("Chrome did not start");
    const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
      type: string;
      webSocketDebuggerUrl: string;
    }[];
    const page = targets.find((t) => t.type === "page")!;
    this.ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error("CDP connection failed"));
    });
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(String(event.data)) as CdpMessage;
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg);
      }
    };
    await this.send("Page.enable");
    await this.send("Runtime.enable");
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<CdpMessage> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async goto(url: string): Promise<void> {
    await this.send("Page.navigate", { url });
    for (let i = 0; i < 100; i++) {
      if ((await this.evaluate("document.readyState")) === "complete") return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out loading ${url}`);
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.result?.value as T;
  }

  /** Presses Tab (or another key) as a real key event. */
  async key(key: string, code: string, keyCode: number): Promise<void> {
    // Enter and Space need their text, or Chrome doesn't activate the focused button.
    const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
    for (const type of ["keyDown", "keyUp"]) {
      await this.send("Input.dispatchKeyEvent", {
        type,
        ...(type === "keyDown" && text ? { text } : {}),
        key,
        code,
        windowsVirtualKeyCode: keyCode,
        nativeVirtualKeyCode: keyCode,
      });
    }
  }

  async close(): Promise<void> {
    this.ws?.close();
    this.proc?.kill("SIGKILL");
    await new Promise((r) => setTimeout(r, 300));
    if (this.dir) rmSync(this.dir, { recursive: true, force: true });
  }
}
