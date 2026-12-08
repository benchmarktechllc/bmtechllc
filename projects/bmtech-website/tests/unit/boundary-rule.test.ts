/**
 * Proves the concept import-boundary rule (import/no-restricted-paths) using
 * ESLint's Node API and the project's real flat config (eslint.config.mjs).
 *
 * Fixtures live in an os.tmpdir() project (own tsconfig + src/ tree) which is
 * used as ESLint's cwd, so nothing is ever written under the real src/. The
 * real config file is passed via overrideConfigFile. eslint-plugin-import
 * resolves zone paths against process.cwd() unless `basePath` is given, so we
 * read the real rule options from the real config and re-apply them unchanged
 * with only `basePath` pointed at the temp project (no process.chdir).
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { ESLint, type Linter } from "eslint";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const realRoot = path.resolve(__dirname, "../..");
const RULE = "import/no-restricted-paths";
const NAME = "target";

let tmp: string;

type RuleEntry = [Linter.Severity, { zones: unknown[] }];

/** The real import resolver settings (typescript + node) from eslint.config.mjs. */
async function realResolverSettings(): Promise<{ typescript: object }> {
  // @ts-expect-error plain .mjs config without type declarations
  const mod = (await import("../../eslint.config.mjs")) as { default: unknown };
  const configs = mod.default as { settings?: Record<string, unknown> }[];
  const hit = configs.map((c) => c.settings?.["import/resolver"]).find((r) => r);
  if (!hit) throw new Error("import/resolver settings not found in eslint.config.mjs");
  return hit as { typescript: object };
}

/** The real rule settings (zones etc.) from eslint.config.mjs. */
async function realRuleEntry(): Promise<RuleEntry> {
  // @ts-expect-error plain .mjs config without type declarations
  const mod = (await import("../../eslint.config.mjs")) as { default: unknown };
  const configs = mod.default as { rules?: Record<string, unknown> }[];
  const hit = configs.map((c) => c.rules?.[RULE]).find((r) => Array.isArray(r));
  if (!hit) throw new Error(`${RULE} not found in eslint.config.mjs`);
  return hit as RuleEntry;
}

function write(rel: string, content: string) {
  const file = path.join(tmp, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

async function lint(importerRel: string, code: string) {
  const [severity, opts] = await realRuleEntry();
  const resolverSettings = await realResolverSettings();
  const eslint = new ESLint({
    cwd: tmp,
    overrideConfigFile: path.join(realRoot, "eslint.config.mjs"),
    overrideConfig: {
      settings: {
        "import/resolver": {
          ...resolverSettings,
          typescript: { ...resolverSettings.typescript, project: path.join(tmp, "tsconfig.json") },
        },
      },
      rules: { [RULE]: [severity, { ...opts, basePath: tmp }] },
    },
  });
  const [result] = await eslint.lintText(code, {
    filePath: path.join(tmp, importerRel),
    warnIgnored: false,
  });
  if (!result) throw new Error(`ESLint returned no result for ${importerRel}`);
  return result.messages;
}

const restricted = (msgs: { ruleId: string | null }[]) => msgs.filter((m) => m.ruleId === RULE);

beforeAll(() => {
  tmp = realpathSync(mkdtempSync(path.join(os.tmpdir(), "bmtech-boundary-")));
  write(
    "tsconfig.json",
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "esnext",
        moduleResolution: "bundler",
        strict: true,
        noEmit: true,
        paths: { "@/*": ["./src/*"] },
      },
      include: ["src"],
    }),
  );
  for (const rel of [
    `src/concepts/blueprint/${NAME}.ts`,
    `src/concepts/control-room/${NAME}.ts`,
    `src/core/${NAME}.ts`,
  ]) {
    write(rel, "export const value = 1;\n");
  }
});

afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

describe("concept import boundary", () => {
  const cases = [
    {
      name: "blueprint -> control-room (relative)",
      importer: "src/concepts/blueprint/x.ts",
      spec: `../control-room/${NAME}`,
    },
    {
      name: "control-room -> blueprint (relative)",
      importer: "src/concepts/control-room/x.ts",
      spec: `../blueprint/${NAME}`,
    },
    {
      name: "blueprint -> control-room (alias)",
      importer: "src/concepts/blueprint/x.ts",
      spec: `@/concepts/control-room/${NAME}`,
    },
    {
      name: "control-room -> blueprint (alias)",
      importer: "src/concepts/control-room/x.ts",
      spec: `@/concepts/blueprint/${NAME}`,
    },
  ];

  it.each(cases)("rejects $name", async ({ importer, spec }) => {
    const msgs = await lint(importer, `import { value } from '${spec}';\nexport default value;\n`);
    expect(restricted(msgs).length).toBeGreaterThan(0);
  });

  const allowed = [
    { importer: "src/concepts/blueprint/x.ts", spec: `../../core/${NAME}` },
    { importer: "src/concepts/blueprint/x.ts", spec: `@/core/${NAME}` },
    { importer: "src/concepts/control-room/x.ts", spec: `../../core/${NAME}` },
    { importer: "src/concepts/control-room/x.ts", spec: `@/core/${NAME}` },
  ];

  it.each(allowed)("allows $importer importing $spec", async ({ importer, spec }) => {
    const msgs = await lint(importer, `import { value } from '${spec}';\nexport default value;\n`);
    expect(restricted(msgs)).toEqual([]);
    expect(msgs.filter((m) => (m as { fatal?: boolean }).fatal)).toEqual([]);
    // Guard against an unresolved import being mistaken for a pass.
    expect(msgs.filter((m) => m.ruleId === "import/no-unresolved")).toEqual([]);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(path.join(dir, e.name))
      : /\.(ts|tsx)$/.test(e.name)
        ? [path.join(dir, e.name)]
        : [],
  );
}

describe.each([
  { concept: "blueprint", other: "control-room" },
  { concept: "control-room", other: "blueprint" },
])("real $concept files respect the boundary", ({ concept, other }) => {
  const dir = path.join(realRoot, "src/concepts", concept);

  it(`has ${concept} source files and none import ${other}`, async () => {
    const files = existsSync(dir) ? walk(dir) : [];
    expect(files.length).toBeGreaterThan(0);
    const eslint = new ESLint({ cwd: realRoot });
    const results = await eslint.lintFiles(files);
    const bad = results.flatMap((r) =>
      r.messages.filter((m) => m.ruleId === RULE).map((m) => `${r.filePath}: ${m.message}`),
    );
    expect(bad).toEqual([]);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src).not.toMatch(new RegExp(`concepts/${other}|\\.\\./${other}`));
    }
  });
});
