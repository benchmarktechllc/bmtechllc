import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../..", import.meta.url));

/** Runs the script with a fake `docker` that prints canned logs and records its arguments. */
function run(args: string[], logs: string) {
  const dir = mkdtempSync(join(tmpdir(), "tunnel-"));
  writeFileSync(join(dir, "logs.txt"), logs);
  writeFileSync(
    join(dir, "docker"),
    `#!/bin/sh\necho "$@" >> "${dir}/calls.txt"\ncat "${dir}/logs.txt"\n`,
  );
  chmodSync(join(dir, "docker"), 0o755);
  const res = spawnSync("sh", [join(root, "scripts/tunnel-url.sh"), ...args], {
    env: { PATH: `${dir}:${process.env.PATH}` },
    encoding: "utf8",
  });
  const callsFile = join(dir, "calls.txt");
  const calls = existsSync(callsFile) ? readFileSync(callsFile, "utf8") : "";
  return { ...res, calls };
}

const logs = `
cloudflared  | INF Requesting new quick Tunnel on trycloudflare.com...
cloudflared  | INF |  https://old-one-two.trycloudflare.com  |
cloudflared  | ERR failed https://api.trycloudflare.com/tunnel
cloudflared  | INF |  https://new-three-four.trycloudflare.com  |
cloudflared  | ERR retry https://api.trycloudflare.com/tunnel
`;

describe("tunnel-url.sh", () => {
  it("prints the latest voice tunnel address and the Twilio webhook URLs, as before", () => {
    const r = run([], logs);
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe("https://new-three-four.trycloudflare.com");
    expect(r.stderr).toContain("https://new-three-four.trycloudflare.com/twiml");
    expect(r.calls.trim()).toBe("compose logs cloudflared");
  });

  it("prints the dashboard tunnel address from cloudflared-web, without Twilio lines", () => {
    const r = run(["cloudflared-web"], logs);
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe("https://new-three-four.trycloudflare.com");
    expect(r.stderr).toContain("BETTER_AUTH_URL=https://new-three-four.trycloudflare.com");
    expect(r.stderr).not.toContain("/twiml");
    expect(r.calls.trim()).toBe("compose --profile dashboard-tunnel logs cloudflared-web");
  });

  it("only reads logs: it never starts or restarts anything", () => {
    for (const args of [[], ["cloudflared-web"]]) {
      expect(run(args, logs).calls).not.toMatch(/\b(up|restart|start|stop|rm|down)\b/);
    }
  });

  it("fails clearly with no address, and refuses other service names", () => {
    expect(run(["cloudflared-web"], "nothing here").status).toBe(1);
    expect(run(["voice"], logs).status).toBe(2);
  });
});
