# shared-ui: headless hooks

No styling, no testids. Variants bind these to their own markup. Import from `src/shared-ui` (index.ts).

| Hook | Returns (main parts) | Events |
|---|---|---|
| `useRoi({initial?, consumePreset?})` | `draft[field]`, `setField(field,text)`, `normalize(field)` on blur, `display` (formatted strings  hours only), `result`, `summary`, `copySummary()`, `copyStatus`, `applyPreset(p)`, `reset()` | roi_start, roi_complete, roi_copy |
| `useAssessment()` | `question`, `select(qid, optionNumber)`, `next/back/restart`, `canNext`, `isResult`, `result` (score, bandLabel, meaning[3], recommended, industry) | assessment_start, assessment_step, assessment_complete |
| `useIntake({source?})` | `step`, `data`, `errors`, `setField`, `blur(field)`, `next()`, `back()`, `submit()`, `done`, `firstName`, `savedLocally` + `localNote` (dev note), `focusField`+`focusNonce` (focus the field when nonce changes) | intake_start, intake_step, intake_submit |
| `useTriage()` | `samples`, `pickSample(i)`, `text/setText`, `classify()`, `result`, `status`, `approve/reject`, `audit`, `reset` | demo_start, demo_complete, demo_approve |
| `useAsk()` | `chips`, `pickChip(i)`, `input/setInput`, `submit()`, `answer` (abstained, answer, citations[{title,source,anchor}]), `openCitation(anchor)` | demo_start, demo_complete |
| `useExtract()` | `samples`, `pickSample(i)`, `text/setText`, `run()`, `result` (fields with start/end/color, poCheck), `reset` | demo_start, demo_complete |
| `useMapper(initial=null)` | `patterns`, `select(id)`, `pattern`, `steps`, `preset`, `handOffToRoi()` | demo_start, demo_complete (outcome mapped) |
| `usePageView()` | mount once inside the router: page_view per route and delegated clicks | page_view, cta_click, nav_click |
| `useScrollDepth()` | mount on home | scroll_depth |

Delegated click tracking (do not also call `track`): `data-cta="book_teardown" data-cta-location="hero"` gives cta_click;
`data-nav="<target>"` gives nav_click. Call `track("industry_select" | "case_study_open" | "insight_open", {...})` directly.

Demos show their result after the run action (Classify, Ask, Extract, a sample or a chip); after that, editing the input re-runs live.
Intake: `?from=assessment|roi|demo` sets the source. `from=assessment` with stored answers opens at step 2 with the need prefilled.
ROI: `?preset=<mapper id | industry slug>` or `useMapper().handOffToRoi()` applies a preset when `useRoi` mounts.

Components: `<Placeholder id="PH-12">text</Placeholder>`, `<Example>` (industry time sinks, ROI presets), `<AbDashboard/>` for `/__ab`.
Fonts: `loadFonts(variant)` runs from main.tsx; per-font helpers in `fonts/`.

## Fable round: conversion-path components (shared, all three variants)
- `CalEmbed`: the only scheduler. One Cal.com iframe (`SCHEDULING_URL`), shown only after the lead is saved (`useIntake().done`). No other Cal.com link anywhere.
- `useIntake`: two required steps (need, then name + email; company optional). `submit()` at step 2 saves the lead and fires `intake_submit`; `saveDetails()` stores timeline / team size / heard-from on the same lead (`intake_details`).
- `FirstConversation`, `ReplyLine` (PH-12 placeholders), `DataNote`, `FaqBlock` (`ids` subset), `SecurityBlock`: copy comes from `src/content/{conversation,faq,security}.ts`, identical in every variant. Restyle from the variant root via `.bmt-*` classes or the `*ClassName` props.
- `BuildShot`: labelled slot for a real build screenshot (PH-15, fictional data; project slots only).
