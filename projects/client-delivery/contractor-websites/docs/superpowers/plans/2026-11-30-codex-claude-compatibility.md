# Codex–Claude Compatibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the existing Claude Code configuration while making its agents and shared skills available to Codex.

**Architecture:** Retain `.claude/` as the source of truth. Expose its skills through `.agents/skills`, and generate Codex agent TOML definitions which retain each source agent's instructions verbatim while declaring the closest Codex model and appropriate read-only execution constraints.

**Tech Stack:** Codex custom-agent TOML, filesystem symlinks, JSON configuration inspection.

**Spec:** `AGENTS.md`; user request of 2026-11-30.

## Global Constraints

- Do not delete or change anything in `.claude/`.
- Preserve each Claude agent's instruction body word for word.
- Architect and reviewer are read-only; reviewer may run `git diff`.
- Do not resume Slice 1b until the user approves the setup artifacts.
- List every created file and all Claude hooks not recreated in Codex.

## Review Focus

- Symlink targets resolve from their parent directories, not the workspace root.
- Each TOML file remains syntactically valid after verbatim Markdown is embedded.
- Read-only agent permissions do not accidentally permit edits or commits.
- Model substitutions preserve the source agent's intended reasoning level.
- No hidden edits occur below `.claude/`.

---

### Task 1: Establish compatibility links

**Files:**
- Create if absent: `AGENTS.md`
- Create if absent: `.agents/skills`

- [ ] **Step 1: Inspect existing paths**

Run: `ls -la AGENTS.md CLAUDE.md .agents/skills .claude/skills`
Expected: existing links are retained only when their targets match the requested configuration.

- [ ] **Step 2: Create missing links**

Create `AGENTS.md -> CLAUDE.md` and `.agents/skills -> ../.claude/skills` only if absent.

- [ ] **Step 3: Verify links resolve**

Run: `readlink -f AGENTS.md .agents/skills`
Expected: links resolve to `CLAUDE.md` and `.claude/skills`.

### Task 2: Translate Claude agents to Codex custom agents

**Files:**
- Create: `.codex/agents/architect.toml`
- Create: `.codex/agents/backend-dev.toml`
- Create: `.codex/agents/frontend-dev.toml`
- Create: `.codex/agents/reviewer.toml`
- Create: `.codex/agents/tester.toml`

- [ ] **Step 1: Verify current Codex custom-agent schema in official documentation**

Read current OpenAI Codex documentation and select supported TOML keys.

- [ ] **Step 2: Map source front matter to Codex metadata**

Use a Codex model suited to each original role and embed the full source instructions unchanged. Point skill paths to `.agents/skills/`.

- [ ] **Step 3: Enforce read-only roles**

Restrict architect and reviewer to read-only capabilities; permit only the reviewer’s `git diff` command as required.

- [ ] **Step 4: Validate TOML and instruction preservation**

Parse every file and compare its embedded instructions with the original source text.

### Task 3: Audit hooks and request approval

**Files:**
- Read only: `.claude/settings.json`

- [ ] **Step 1: List hooks that will not be recreated**

Report hook events, commands, and the reason no Codex replacement is created yet.

- [ ] **Step 2: Present the artifact list and stop**

List created files and wait for explicit user approval before reading session state or resuming the slice.
