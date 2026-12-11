import { describe, expect, it } from "vitest";
import { loadVoiceEnv } from "../src/env";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  TWILIO_AUTH_TOKEN: "secret-value-123",
  ANTHROPIC_API_KEY: "sk-test-not-real",
};

describe("loadVoiceEnv", () => {
  it("applies defaults and treats an empty PUBLIC_BASE_URL as unset", () => {
    const env = loadVoiceEnv({ ...base, PUBLIC_BASE_URL: "" });
    expect(env.PORT).toBe(8080);
    expect(env.PUBLIC_BASE_URL).toBeUndefined();
  });

  it("strips a trailing slash and requires https", () => {
    expect(
      loadVoiceEnv({ ...base, PUBLIC_BASE_URL: "https://voice.example.com/" }).PUBLIC_BASE_URL,
    ).toBe("https://voice.example.com");
    expect(() => loadVoiceEnv({ ...base, PUBLIC_BASE_URL: "http://voice.example.com" })).toThrow();
  });

  it("names missing variables without printing values", () => {
    try {
      loadVoiceEnv({ DATABASE_URL: "not a url", TWILIO_AUTH_TOKEN: "" });
      expect.unreachable();
    } catch (err) {
      const message = (err as Error).message;
      expect(message).toContain("DATABASE_URL");
      expect(message).toContain("TWILIO_AUTH_TOKEN");
      expect(message).not.toContain("not a url");
    }
  });

  it("takes FAULT_MODEL_FAILURE_FROM only as a US number, empty meaning off", () => {
    expect(loadVoiceEnv({ ...base, FAULT_MODEL_FAILURE_FROM: "" }).FAULT_MODEL_FAILURE_FROM).toBe(
      undefined,
    );
    expect(
      loadVoiceEnv({ ...base, FAULT_MODEL_FAILURE_FROM: "(555) 010-0199" })
        .FAULT_MODEL_FAILURE_FROM,
    ).toBe("(555) 010-0199");
    expect(() => loadVoiceEnv({ ...base, FAULT_MODEL_FAILURE_FROM: "12345" })).toThrow(
      /FAULT_MODEL_FAILURE_FROM/,
    );
  });
});
