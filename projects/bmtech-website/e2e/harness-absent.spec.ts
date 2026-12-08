import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test, expect } from "./fixtures";

// Root (production-like) build only: the dev harness must not ship.
test.beforeEach(({ browserName: _b }, testInfo) => {
  test.skip(testInfo.project.name !== "root", "root build only");
});

const NEEDLE = "bmtech-flow-harness";

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const BUILD_HINT =
  "run npm run e2e (it rebuilds e2e-dist first); a bare playwright run uses stale output";

test("GET dev/harness/ is a 404 on root, while the sub-path build serves it (positive control)", async ({
  request,
}) => {
  const res = await request.get("dev/harness/");
  expect(res.status()).toBe(404);
  // The sub-path server only exists in local runs; against a preview URL the 404 above is all we can check.
  test.skip(!!process.env.PREVIEW_URL, "positive control needs the local sub-path server");
  // The same route must exist on the sub-path server, so the 404 above is about the build, not the path.
  const control = await request.get("http://127.0.0.1:4174/preview/e2e/dev/harness/");
  expect(control.status(), `positive control failed: ${BUILD_HINT}`).toBe(200);
  expect(await control.text()).toContain(NEEDLE);
});

test.describe("exported files", () => {
  test.skip(!!process.env.PREVIEW_URL, "needs local build output");

  test("positive control: the sub-path build contains the harness and the marker", () => {
    const page = "e2e-dist/sub/dev/harness/index.html";
    expect(existsSync(page), `${page} missing: ${BUILD_HINT}`).toBe(true);
    const hits = [...walk("e2e-dist/sub")].filter((f) => readFileSync(f).includes(NEEDLE));
    expect(
      hits.length,
      `marker ${NEEDLE} not found in e2e-dist/sub: ${BUILD_HINT}`,
    ).toBeGreaterThan(0);
  });

  test("no dev folder in e2e-dist/root", () => {
    expect(existsSync("e2e-dist/root"), "run npm run e2e (builds first)").toBe(true);
    expect(existsSync("e2e-dist/root/dev")).toBe(false);
  });

  test("no exported file mentions the harness marker", () => {
    for (const dir of ["e2e-dist/root", "out"]) {
      if (!existsSync(dir)) continue;
      const hits = [...walk(dir)].filter((f) => readFileSync(f).includes(NEEDLE));
      expect(hits, `${dir} contains ${NEEDLE}`).toEqual([]);
    }
  });
});
