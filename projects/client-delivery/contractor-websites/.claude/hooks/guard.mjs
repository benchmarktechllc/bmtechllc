#!/usr/bin/env node
// PreToolUse guard for subagents. Wired from each agent's frontmatter as:
//   node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard.mjs" <role>
// Exit 0 = continue through normal permissions; exit 2 = block (stderr is shown to the agent).
// Roles: frontend-dev, backend-dev, tester, reviewer. See docs/DECISIONS.md §3.

import { readFileSync } from "node:fs";
import path from "node:path";

const role = process.argv[2];
const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();

// Writable paths per role (relative to the project dir, POSIX style).
const WRITE_SCOPES = {
  "frontend-dev": [
    /^src\/app\/(?!api\/)/,
    /^src\/components\//,
    /^src\/styles\//,
    /^src\/hooks\//,
    /^public\//,
    /^next\.config\.ts$/,
  ],
  "backend-dev": [
    /^src\/app\/api\//,
    /^src\/lib\//,
    /^src\/data\//,
    /^src\/proxy\.ts$/,
    /^scripts\/(?!pre-commit$)/,
  ],
  tester: [
    /^tests\//,
    /^fixtures\//,
    /^playwright\.config\.ts$/,
    /^vitest\.config\.ts$/,
  ],
  reviewer: [],
};

// Git operations only the main agent may run (after the user's go-ahead).
const FORBIDDEN_GIT =
  /\bgit\s+(commit|push|reset|checkout|switch|rebase|merge|tag|stash|clean|restore|branch\s+-[dDmM]|worktree|cherry-pick|revert|am|apply)\b/;

// Bash allowlists (each segment of a pipeline / && chain must match one prefix).
const BASH_ALLOW = {
  tester: [
    /^npm run (typecheck|lint|build|start|test|e2e|screenshots|format:check)\b/,
    /^npx (playwright|tsc|vitest)\b/,
    /^(ls|cat|head|tail|grep|wc|sort|uniq|find|pwd|echo|true)\b/,
    /^git (status|diff|log|show)\b/,
    /^curl -s(I|S|f)* http:\/\/(localhost|127\.0\.0\.1)[:/]/,
  ],
  reviewer: [
    /^git (--no-pager )?(diff|log|show|status)\b/,
    /^(head|tail|grep|wc)\b/,
  ],
};

function block(msg) {
  process.stderr.write(`[guard:${role}] BLOCKED: ${msg}\n`);
  process.exit(2);
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  block("could not parse hook input; refusing by default.");
}
if (!WRITE_SCOPES[role]) block(`unknown role '${role}'.`);

const tool = input.tool_name;
const ti = input.tool_input || {};

if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
  const target = ti.file_path || ti.notebook_path || "";
  const rel = path
    .relative(projectDir, path.resolve(input.cwd || projectDir, target))
    .split(path.sep)
    .join("/");
  if (rel.startsWith("..") || path.isAbsolute(rel))
    block(`${target} is outside the project.`);
  const ok = WRITE_SCOPES[role].some((re) => re.test(rel));
  if (!ok) {
    block(
      `${role} may not write '${rel}'. Allowed: ${WRITE_SCOPES[role].map(String).join(", ") || "nothing (read-only)"}. ` +
        "Report the needed change to the main agent instead.",
    );
  }
  process.exit(0);
}

if (tool === "Bash") {
  const cmd = String(ti.command || "").trim();
  if (FORBIDDEN_GIT.test(cmd))
    block("git history/branch changes are reserved for the main agent.");
  const allow = BASH_ALLOW[role];
  if (allow) {
    // Strip the harmless stderr merge, then reject redirection, subshells and command separators.
    const cleaned = cmd.replace(/\s2>&1\b/g, "");
    if (/[>`;]|\$\(|<\(|\|\||&(?!&)/.test(cleaned)) {
      block(
        "redirection, subshells, ';' and '||' are not allowed for this role. Use plain commands, '&&' or '|'.",
      );
    }
    if (/\s-(exec|execdir|delete|ok|fprint\w*)\b/.test(cleaned))
      block("find actions (-exec, -delete, -fprint) are not allowed.");
    const segments = cleaned
      .split(/&&|\|/)
      .map((s) => s.trim())
      .filter(Boolean);
    const bad = segments.find((s) => !allow.some((re) => re.test(s)));
    if (bad) block(`command not on the ${role} allowlist: '${bad}'.`);
  }
  process.exit(0);
}

process.exit(0);
