import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const text = readFileSync(
  fileURLToPath(new URL("../../../docker-compose.yml", import.meta.url)),
  "utf8",
);

/** The text of one top-level service block. */
function service(name: string): string {
  const m = text.match(new RegExp(`^ {2}${name}:\\n((?: {4}.*\\n|\\s*\\n| {2}#.*\\n)*)`, "m"));
  if (!m) throw new Error(`no service ${name}`);
  return m[1]!;
}

describe("docker-compose.yml", () => {
  it("puts the dashboard tunnel behind a profile, so a plain `up -d` doesn't start it", () => {
    const s = service("cloudflared-web");
    expect(s).toMatch(/profiles:\s*\[\s*"dashboard-tunnel"\s*\]/);
    expect(s).toContain("--url http://web:3000");
    expect(s).not.toMatch(/ports:/);
  });

  it("leaves the voice tunnel and its command as they were", () => {
    const s = service("cloudflared");
    expect(s).toContain("tunnel --no-autoupdate --url http://voice:8080");
    expect(s).not.toMatch(/profiles:/);
  });

  it("starts the same services as before with no profile: the tunnel stays opt-in", () => {
    const names = [...text.matchAll(/^ {2}([a-z-]+):\n/gm)].map((m) => m[1]!);
    const inServices = names.filter((n) =>
      ["postgres", "voice", "web", "cloudflared", "cloudflared-web"].includes(n),
    );
    const defaultOn = inServices.filter((n) => !/^ {4}profiles:/m.test(service(n)));
    expect(defaultOn).toEqual(["postgres", "voice", "web", "cloudflared"]);
  });

  it("defaults the dashboard address to http://localhost:3000", () => {
    expect(service("web")).toContain("BETTER_AUTH_URL: ${BETTER_AUTH_URL:-http://localhost:3000}");
  });

  it("keeps the dashboard's host port on localhost", () => {
    expect(service("web")).toContain('"127.0.0.1:3000:3000"');
  });

  it("uses the same pinned cloudflared image for both tunnels", () => {
    const img = (n: string) => service(n).match(/image: (\S+)/)![1];
    expect(img("cloudflared-web")).toBe(img("cloudflared"));
  });
});
