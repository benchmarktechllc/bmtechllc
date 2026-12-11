import { describe, expect, it } from "vitest";
import { pageRoutes } from "./routes";

// Against a running dashboard (e.g. WEB_BASE_URL=http://127.0.0.1:3000 after
// `docker compose up -d web`). Checks the pages' own session check too: a
// made-up session cookie gets past the proxy but must still land on sign-in.
const base = process.env.WEB_BASE_URL;
const staffPages = pageRoutes().filter((p) => p !== "/sign-in");

describe.skipIf(!base)("running dashboard: every page needs sign-in", () => {
  it.each(staffPages)("%s redirects to sign-in without a session", async (path) => {
    for (const cookie of [undefined, "better-auth.session_token=forged.value"]) {
      const res = await fetch(`${base}${path}`, {
        redirect: "manual",
        headers: cookie ? { cookie } : {},
      });
      expect([303, 307, 308]).toContain(res.status);
      expect(new URL(res.headers.get("location")!, base).pathname).toBe("/sign-in");
    }
  });

  it("serves the sign-in page", async () => {
    const res = await fetch(`${base}/sign-in`, { redirect: "manual" });
    expect(res.status).toBe(200);
  });
});
