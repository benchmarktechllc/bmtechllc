# Review: Slice 3 (core content and schemas), uncommitted changes

Commands (read-only): `npm test` 4 files, 54 tests passed. `npm run typecheck` clean. `npm run lint` clean. `package.json` and lockfile unchanged (`git diff --stat` shows only the two `.gitkeep` deletions). Accessibility and responsiveness: not applicable (no UI).

## Acceptance criteria
- Volumes (12 agents, 6 industries, 4 case studies, 6 articles, 5 steps): met, `tests/unit/content.test.ts:49-58`. Also 2 agents per function (:70) and at least 4 tags (:79).
- Illustrative labels: met. The type requires `illustrative: true` and the test checks it at :260-265.
- Every item validates, ids unique, cross-references resolve: met (:84-108, :179-231). The negative tests (:110-258) show the validators and graph checks can fail, so the passes are not vacuous.
- No invented clients, logos or testimonials: met by content read and by the banned-pattern scan (:268-310). Content is fictional ("A fictional retailer"), with no names, numbers or URLs. Boundaries: content and core import only `core/content/schema`; no `src/concepts` imports; core does not import content. Security: no URLs, network calls, HTML or secrets. Scope: no logic, UI or pages.

## BLOCKING (0)
None.

## SHOULD FIX (3)
1. `src/core/content/validate.ts:169-173`: the date check accepts impossible dates. `Date.parse("2026-02-31T00:00:00Z")` returns a number, so "2026-02-31" validates. Round-trip the parsed date (`new Date(...).toISOString().slice(0,10) === d`) and add a test.
2. `src/core/content/validate.ts:183-191` and `tests/unit/content.test.ts:66`: method-step `order` uniqueness and 1..N contiguity are checked only against the real content in a test. `validateContentGraph` does not check it, so a duplicate order would go undetected there.
3. `tests/unit/content.test.ts:55,57,60-64`: the tests pin exactly 5 tags, 3 credentials and the specific function, industry and tag names. SPEC §6a says only "at least 4 tags" and gives no credentials volume or names. This is over-constrained against the SPEC. Either add credentials (3), the tag set and the six function names to SPEC §6a, or loosen the tests to the SPEC floor (tags at least 4, credentials at least 1).

## NIT (4)
1. `docs/SPEC.md:41` (§6a): add the credentials volume (see SHOULD FIX 3). DECISIONS.md:23 already lists "content schemas" under `src/core/`, so schemas in `src/core/content/` agree with it.
2. `src/core/content/schema.ts:86-87`, `src/content/agents/index.ts:3`, `case-studies/index.ts:3`, `articles/index.ts:12`: `AtLeastTwo<T>` is a test-only convenience that leaks into the public content types. It also suggests a length guarantee the tuple does not give. Prefer plain `Agent[]` and have the tests use `.at()` or a local `first()` helper. Acceptable as is.
3. `tests/unit/content.test.ts:292`: the regex `\bCo\b` could flag legitimate text such as "Co-pilot". Tolerable now. The testimonial regex at :296 covers only straight and curly double quotes, not single-quoted quotes.
4. `src/core/content/validate.ts:101-110`: no id format check (kebab-case) and no check for duplicate entries inside a reference list (for example repeated `industryIds`). `validateContentGraph` assumes well-typed arrays and would throw on a malformed graph, which is fine for compile-time-typed input.

## Counts
BLOCKING 0, SHOULD FIX 3, NIT 4.


## Resolution (main agent, user asked to fix all SHOULD FIX)
1. Fixed: `isRealDate` round-trip check in `validate.ts`; test rejects "2026-02-31".
2. Fixed: `validateContentGraph` checks method-step `order` is unique and contiguous from 1; two new test cases.
3. Fixed by loosening tests: tags now asserted as at least 4 (SPEC §6a), exact tag-name pin removed. Credentials stay pinned at 3 (SPEC §6a now says 3).
NITs not applied.
