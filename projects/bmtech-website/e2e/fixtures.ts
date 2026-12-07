import { test as base, expect } from "@playwright/test";
import { isAllowedRequest } from "./guard";

/**
 * Network guard: every request must be same-origin as the baseURL (or data:/blob:).
 * Anything else is aborted and recorded, and fails the test. Uncaught page errors
 * and any websocket also fail the test.
 */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ context, page, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      const blocked: string[] = [];
      const pageErrors: string[] = [];
      const sockets: string[] = [];

      await context.route("**/*", (route) => {
        const url = route.request().url();
        if (isAllowedRequest(url, origin)) return route.continue();
        blocked.push(url);
        return route.abort();
      });
      page.on("websocket", (ws) => sockets.push(ws.url()));
      page.on("pageerror", (err) => pageErrors.push(String(err)));

      await use();

      expect(blocked, "non-same-origin requests").toEqual([]);
      expect(sockets, "websocket connections").toEqual([]);
      expect(pageErrors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
