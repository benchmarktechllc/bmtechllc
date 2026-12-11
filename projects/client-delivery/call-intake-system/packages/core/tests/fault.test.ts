import { describe, expect, it } from "vitest";
import { isFaultCaller, SimulatedModelFailure, failingModelClient } from "../src/engine";

describe("demo fault switch", () => {
  it("matches only the configured number, in any US format", () => {
    expect(isFaultCaller("+15550100199", "(555) 010-0199")).toBe(true);
    expect(isFaultCaller("+15550100199", "1-555-010-0199")).toBe(true);
    expect(isFaultCaller("+15550100198", "(555) 010-0199")).toBe(false);
  });

  it("is off when unset, and never matches a blocked caller ID", () => {
    expect(isFaultCaller("+15550100199", undefined)).toBe(false);
    expect(isFaultCaller(null, "+15550100199")).toBe(false);
    expect(isFaultCaller("anonymous", "+15550100199")).toBe(false);
  });

  it("fails every request without calling the API", async () => {
    const stream = failingModelClient.stream({} as never);
    await expect(stream.finalMessage()).rejects.toBeInstanceOf(SimulatedModelFailure);
  });
});
