# Review: Slice 5 (core simulation, store, badge) — uncommitted changes

Evidence: `npm test` 11 files / 192 tests pass; `npm run typecheck` and `npm run lint` clean. `package.json` unchanged (no new deps). No `fetch`, XHR, cookies, `dangerouslySetInnerHTML` or secrets in the new files. No cross-concept imports; `core/` and `ui/` import nothing from concepts.

## Acceptance check

| Criterion | Verdict | Evidence |
|---|---|---|
| Engine deterministic, covers every content agent | Met | simulation.test.ts:7-30 loops over all `agents` |
| Typed, versioned store, namespaced keys | Met | store.ts:120 key `bmtech:<concept>:<name>`; store.test.ts:56-78 |
| clear-all | Met, see S3 | store.test.ts:184-197 |
| Fallback: unavailable / full / corrupt / older version | Met | store.test.ts:89-150 |
| `SimulatedBadge` unstyled, concept-neutral | Met | SimulatedBadge.tsx; simulated-badge.test.ts |

Scheduler refactor: behavior preserved. The old code encoded per code point and the new code encodes the whole string. Both give the same UTF-8 bytes, including U+FFFD for lone surrogates. hash.test.ts:33-39 pins 4 fixtures, and the FNV vectors are correct. Deleting `src/ui/.gitkeep` is fine.

Accessibility and responsiveness: not applicable (no rendered page). The badge is a plain text `<span>`.

## BLOCKING

None.

## SHOULD FIX

- S1. `src/core/store/index.ts:98-106`, `Store<T>` has no `getServerSnapshot` equivalent. `useSyncExternalStore` requires one under SSR or static export, and Next prerenders every page. A consumer must also render the defaults on the server and on the first client render, or hydration mismatches. Today `get()` on the client returns persisted data on the first render. Add something like `getServerSnapshot()` returning `defaults` (and a static status), and document the hydration pattern. Slice 6 will hit this first. A test would call `get()` with no window and assert the result equals `defaults`.
- S2. `store/index.ts:146-153`, `:161-176`. A corrupt, older or newer-version key blocks persistence permanently. In memory mode `set()` never writes (line 190) and `reset()` never removes the key (line 203). The user sees the notice on every load until they run `clearAll`. Spec 6b only requires an in-memory fallback, so this is a design choice. Decide explicitly, and either overwrite on first `set()` or make the "clear my data" copy and flow always call `clearAll`. Test store.test.ts:151 locks in the current behavior. Also untested is a newer version (`v: 2`). The code treats it as "version", which is fine but unpinned.
- S3. `store/index.ts:255-262`, `clearAll` aborts all remaining removals if one `removeItem` throws. The loop `catch` wraps the whole loop. `removedKeys` then under-reports, and the stores re-probe and re-read the surviving data. Put try/catch around each `removeItem`. store.test.ts:211 only checks "does not throw" with a `key()` that throws first, so a mid-loop failure is untested.
- S4. `store/index.ts:229-236`, the module-level `live` set never removes entries, so stores leak, and HMR or repeated `createStore` calls accumulate. Make it a `WeakRef` set or return a `dispose`. Stale duplicate stores for the same key will also each write independently (see N5).
- S5. Missing tests for the stability contract. `get()` and `status()` must return referentially stable values between changes, or `useSyncExternalStore` loops. This holds today (`data` and `snapshot` are only reassigned on change), but no test asserts `expect(s.get()).toBe(s.get())` or `status()` identity. Add this, plus status identity changing only after a real change. Also untested: `dismissNotice` followed by `clearAll` (dismissal resets), and a store created before `window` exists.
- S6. simulation.test.ts:7-30 proves determinism only by calling twice. No golden fixture pins `runId` or `durationMs` for a known agent and seed, unlike the referenceCode fixtures. A change to the hash or modulo would pass silently. Add 1-2 pinned values.

## NIT

- N1. `store/index.ts:176`, `:194`. Error classification is loose. A throwing `validate` is reported as "unavailable". `JSON.stringify` failures (circular, BigInt) in `set()` flip the whole store to memory with "unavailable" (also line 192). Firefox's `NS_ERROR_DOM_QUOTA_REACHED` and Safari private-mode write failures are reported as "unavailable" or "full" inconsistently. Check `code === 22 || 1014` as well as `name`.
- N2. `store/index.ts:123`, `:202`. `get()` returns the shared `opts.defaults` object. A caller that mutates it corrupts the defaults for later resets. Freeze it or document immutability.
- N3. `store/index.ts:120`. `name` and `concept` are not validated. An empty or colon-containing `name` is allowed. Two stores with the same concept and name silently share a key. Unlike a prefix collision, there is no actual prefix collision between the two concept names, so `clearAll` is correct.
- N4. No cross-tab `storage` event handling. A second tab can overwrite or resurrect data after `clearAll`. Acceptable for a prototype, but note it in DECISIONS or NOTES.
- N5. `store/index.ts:221`. `dismissNotice` always builds a new snapshot object, even if already dismissed, which causes a needless re-render. Guard with `if (dismissed) return`.
- N6. `SimulatedBadge.tsx:5`. The `label` override lets a caller drop the word "Simulated", which SPEC §8 requires visibly. Consider a `suffix` prop, or keep the override but note the rule in a comment.
- N7. `simulation/index.ts:23`, `:25`. `${agent.id}|${seed}` is ambiguous if ids or seeds contain `|` (theoretical collision). The run output has no `simulated: true` flag, so UI consumers must remember the badge. Throwing a `RangeError` on empty steps is consistent with the "programming error throws" rule, but `validate.ts` already enforces non-empty steps, so the throw is a backstop only.
- N8. simulation.test.ts:12 asserts `agents.length >= 2`, while SPEC §6a promises 12 agents. This is not this slice's concern, but a stricter assertion would live in the content tests.

## Docs gaps (for you to write)

- SPEC §6a has no "Simulated run" definition. Missing: the `RUN-` plus 6 Crockford characters id derived from FNV-1a of `agentId|seed`, step durations of 400–1600 ms deterministic per step, `totalMs`, the `unknown-agent` Result, and throws on empty steps.
- SPEC §6a/§6b have no "Store" definition. Missing: key format `bmtech:<concept>:<name>`, the `{v, data}` envelope, `STORE_VERSION = 1`, the four fallback reasons, the notice/dismiss rules, `clearAll` semantics (only keys of the two concepts, resets live stores, re-probes storage), and the SSR/hydration contract (see S1).
- SPEC §6a "Scheduler" still describes the hash inline. Add a pointer to the shared `core/hash.ts` (FNV-1a and Crockford).
- SPEC §8/§6a: the `SimulatedBadge` contract (`data-simulated` attribute, default label "Simulated") is not recorded.

## Summary

BLOCKING 0 · SHOULD FIX 6 · NIT 8 · docs gaps 4
