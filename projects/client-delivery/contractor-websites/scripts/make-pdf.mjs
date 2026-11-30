// Renders /vance/portfolio/print to public/vance/portfolio.pdf using the installed Playwright Chromium.
// Usage: npm run build && npm run make:pdf   (set PDF_BASE_URL to reuse a running server)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { connect } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3210;
const PRINT_PATH = "/vance/portfolio/print";
const OUT = path.join(ROOT, "public", "vance", "portfolio.pdf");

/** @param {string} url @param {number} timeoutMs @returns {Promise<void>} */
async function waitForOk(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let last = "no response";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
      last = `status ${res.status}`;
    } catch (err) {
      last = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} did not return 200 (${last})`);
}

/** Rejects if the server exits or errors before it answers. @param {import("node:child_process").ChildProcess} server @returns {Promise<never>} */
function serverDied(server) {
  return new Promise((_, reject) => {
    server.on("error", (err) =>
      reject(new Error(`next start failed: ${err.message}`)),
    );
    server.on("exit", (code, signal) =>
      reject(
        new Error(`next start exited early (code ${code}, signal ${signal})`),
      ),
    );
  });
}

/** Kills the server's process group, waits for exit, falls back to SIGKILL. @param {import("node:child_process").ChildProcess} server */
async function stopServer(server) {
  if (server.exitCode !== null || server.signalCode !== null || !server.pid)
    return;
  const exited = new Promise((resolve) => server.once("exit", resolve));
  const signalGroup = (/** @type {NodeJS.Signals} */ sig) => {
    try {
      process.kill(-(/** @type {number} */ (server.pid)), sig);
    } catch {
      // already gone
    }
  };
  signalGroup("SIGTERM");
  const timeout = new Promise((resolve) =>
    setTimeout(resolve, 5000, "timeout"),
  );
  if ((await Promise.race([exited, timeout])) === "timeout") {
    signalGroup("SIGKILL");
    await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
  }
}

/** True if something accepts TCP connections on the port. @returns {Promise<boolean>} */
function portInUse() {
  return new Promise((resolve) => {
    const socket = connect({ port: PORT, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function main() {
  /** @type {import("node:child_process").ChildProcess | undefined} */
  let server;
  let baseUrl = process.env.PDF_BASE_URL;
  const onSignal = () => {
    if (server?.pid) {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        // already gone
      }
    }
    process.exit(130);
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  if (!baseUrl) {
    if (!existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
      throw new Error("No production build found: run npm run build first.");
    }
    if (await portInUse()) {
      throw new Error(
        `Port ${PORT} is already in use. Stop the process using it, or set PDF_BASE_URL to reuse a running server.`,
      );
    }
    baseUrl = `http://localhost:${PORT}`;
    server = spawn(
      path.join(ROOT, "node_modules", ".bin", "next"),
      ["start", "-p", String(PORT)],
      { cwd: ROOT, stdio: "ignore", detached: true },
    );
  }
  try {
    const url = new URL(PRINT_PATH, baseUrl).toString();
    if (server)
      await Promise.race([waitForOk(url, 60_000), serverDied(server)]);
    else await waitForOk(url, 60_000);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      const res = await page.goto(url, { waitUntil: "networkidle" });
      if (!res || res.status() !== 200) {
        throw new Error(
          `${url} returned status ${res ? res.status() : "none"}`,
        );
      }
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => document.fonts.ready);
      mkdirSync(path.dirname(OUT), { recursive: true });
      await page.pdf({ path: OUT, format: "Letter", printBackground: true });
    } finally {
      await browser.close();
    }
    console.log(`Wrote ${path.relative(ROOT, OUT)}`);
  } finally {
    if (server) await stopServer(server);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
