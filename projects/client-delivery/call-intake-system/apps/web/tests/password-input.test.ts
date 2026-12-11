import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromePath, HeadlessChrome } from "./helpers/headless-chrome";

const webDir = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(webDir, p), "utf8");

describe("PasswordInput usage", () => {
  it("is used by the sign-in form and every field of the change-password form", () => {
    const signIn = read("app/sign-in/sign-in-form.tsx");
    const account = read("app/(staff)/account/change-password-form.tsx");
    expect(signIn).toContain("<PasswordInput");
    expect(signIn).not.toMatch(/type="password"/);
    expect(account.match(/<PasswordInput/g)).toHaveLength(3);
    expect(account).not.toMatch(/type="password"/);
    for (const a of ['autoComplete="current-password"']) expect(signIn).toContain(a);
    expect(account.match(/autoComplete="new-password"/g)).toHaveLength(2);
    expect(account).toContain('autoComplete="current-password"');
  });

  it("is a client component whose button is type=button and starts hidden", () => {
    const src = read("components/ui/password-input.tsx");
    expect(src.startsWith('"use client"')).toBe(true);
    expect(src).toContain('type="button"');
    expect(src).toContain("useState(false)");
    expect(src).not.toMatch(/tabIndex=\{-1\}/);
  });
});

// Browser checks on the running dashboard (WEB_BASE_URL), with a local Chrome.
const base = process.env.WEB_BASE_URL;

describe.skipIf(!base || !chromePath)("PasswordInput in the browser (/sign-in)", () => {
  let chrome: HeadlessChrome;
  const state = () =>
    chrome.evaluate<{
      type: string;
      label: string | null;
      pressed: string | null;
      btnType: string;
    }>(
      `(() => { const i = document.querySelector('#password');
        const b = i.parentElement.querySelector('button');
        return { type: i.type, label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), btnType: b.type }; })()`,
    );

  beforeAll(async () => {
    chrome = new HeadlessChrome();
    await chrome.launch();
    await chrome.goto(`${base}/sign-in`);
  }, 30_000);

  afterAll(async () => {
    await chrome?.close();
  });

  it("starts hidden, with a type=button toggle labelled Show password", async () => {
    expect(await state()).toEqual({
      type: "password",
      label: "Show password",
      pressed: "false",
      btnType: "button",
    });
    expect(await chrome.evaluate(`document.querySelector('#password').autocomplete`)).toBe(
      "current-password",
    );
  });

  it("a click toggles the type and the aria-label, and back", async () => {
    await chrome.evaluate(
      `document.querySelector('#password').parentElement.querySelector('button').click()`,
    );
    expect(await state()).toMatchObject({ type: "text", label: "Hide password", pressed: "true" });
    await chrome.evaluate(
      `document.querySelector('#password').parentElement.querySelector('button').click()`,
    );
    expect(await state()).toMatchObject({
      type: "password",
      label: "Show password",
      pressed: "false",
    });
  });

  it("is reachable with Tab and toggles with the keyboard", async () => {
    await chrome.evaluate(`document.querySelector('#password').focus()`);
    await chrome.key("Tab", "Tab", 9);
    expect(
      await chrome.evaluate(
        `document.activeElement === document.querySelector('#password').parentElement.querySelector('button')`,
      ),
    ).toBe(true);
    await chrome.key("Enter", "Enter", 13);
    expect(await state()).toMatchObject({ type: "text", label: "Hide password" });
    await chrome.key(" ", "Space", 32);
    expect(await state()).toMatchObject({ type: "password", label: "Show password" });
  });

  it("pressing the button does not submit the form", async () => {
    await chrome.evaluate(`window.__submits = 0; document.querySelector('form').addEventListener('submit', (e) => { window.__submits++; e.preventDefault(); });
      document.querySelector('#email').value = 'someone@example.test';
      document.querySelector('#password').value = 'some-password-123';`);
    await chrome.evaluate(
      `document.querySelector('#password').parentElement.querySelector('button').click()`,
    );
    await chrome.evaluate(
      `document.querySelector('#password').parentElement.querySelector('button').click()`,
    );
    await new Promise((r) => setTimeout(r, 500));
    expect(await chrome.evaluate(`window.__submits`)).toBe(0);
    expect(await chrome.evaluate(`location.pathname`)).toBe("/sign-in");
  });
});
