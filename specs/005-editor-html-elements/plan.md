# Implementation Plan: Editor Visual Elements in HTML

**Branch**: `005-editor-html-elements` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-editor-html-elements/spec.md`

## Summary

Move every visual part of the editor out of JavaScript (markup built in code in 25 files, about 8,800 lines in
`editor/`) into one .html file per screen, panel, pop-up, builder, card or pin in `editor/elements/`. Each file
has its markup in a `<template>`, its own styles in a `<style>`, and a script that only gives data and wires
behaviour. Authors must notice no difference.

Technical approach (see [research.md](research.md)):
- **Shared pieces** (R1): reading an element file, the escaping template and fetching move to
  `engine/template.js`, shared with the player, which keeps its redraw.
- **Editor renderer** (R2–R4): a small renderer, `editor/elements.js`.
  - It **patches in place**, so the field being typed in is never replaced.
  - Events are **delegated**, with identity carried in `data-*` attributes.
  - `part(...)` includes a shared element.
  - `Editor.ui.mount(...)` returns a Node, so moved and unmoved code work side by side.
- **Registries unchanged** (R5): views, quick-flow steps, pop-ups and pins keep their shape. Small visual .js
  files are replaced by element files that register themselves.
- **Proof** (R8, R9): each area's screens are recorded before it moves and compared automatically afterwards
  (text, roles, names, states, focus order). A rule test stops markup from coming back into .js files.
- **Order** (R10): foundations, shared parts, shell, views, pop-ups and builders, quick flows, Workshop,
  clean-up.

## Technical Context

**Language/Version**: HTML, CSS and JavaScript (ES2022) as supported by current Chrome, Edge, Firefox and Safari.
No build step.

**Primary Dependencies**: none. The engine (`engine/*.js`) is shared with the player.

**Storage**: none new. Drafts and the author profile stay in browser storage, unchanged (Principle V).

**Testing**: the in-browser suite `tests/index.html` (`tests/runner.js`), run headless with
`powershell -File tests\headless.ps1`. New: `tests/screens.js` + `tests/screens.test.js` with
`tests/baseline/screens.json`, `tests/rule.test.js`, `tests/elements.test.js` (renderer guarantees).

**Target Platform**: modern browsers, served by `start.bat` on 127.0.0.1. Phones (360–430 CSS px, touch) first,
desktop fully supported.

**Project Type**: static web application (engine + player + editor), no server code.

**Performance Goals**: with a 200-document game, opening a document, switching views, opening a pop-up and
redrawing the board are at most 10% slower than today (SC-006). Typing never waits on a redraw.

**Constraints**:
- No dependencies, no build, light DOM only.
- No change to anything authors see.
- Byte-identical round-trip.
- Every area shippable on its own.

**Scale/Scope**: about 45 element files (estimate: 9 shared parts, 6 shell parts, 6 views, 5 pop-up and builder
elements, 10 quick-flow elements, 12 Workshop elements). 25 .js files lose their markup code, and about 12
purely visual .js files are removed. 2 stylesheets get slimmer.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Maintainability First | No build or dependencies. Engine/player/editor boundaries kept: `engine/template.js` does not touch the page, and the editor renderer lives in `editor/`. A new view, step, pin or pop-up is one .html file plus one list entry. New abstraction: one renderer (about 250 lines), justified by FR-011 and FR-019 (see Complexity Tracking). | ✅ |
| II. Rich Author and Player Experience | Nothing visible changes. Proven by screen baselines (text, names, roles, states, focus order) at 360 px and desktop, plus existing layout and touch-target tests. Typing is protected by patching in place. Plain-words messages for a missing element and for opening from disk. | ✅ |
| III. Code Quality and Coherence | One reader and one escaper for element files, shared by player and editor. The editor's own redraw is a deliberate, clarified split (Option C), recorded below. Each element is defined once; shared parts are included, not copied. | ✅ (justified split) |
| IV. Tests Keep the Parts Coherent | Baselines recorded before each area moves. Renderer guarantees tested. A rule test enforces Principle VI. Round-trip, sample-game and existing editor and Workshop tests stay green after every area. | ✅ |
| V. Files Are the Source of Truth | No game data in element state. Saves are byte-identical. Drafts and profile untouched. | ✅ |
| VI. Visual Elements Live in HTML | This feature fulfils it for the editor and removes the known gap listed in constitution v1.4.0. | ✅ |
| Quality gates | Each area merges only with: full suite passing, zero sample problems, round-trip passing, and a manual look at 360 px with touch then desktop. | ✅ |

**Post-design re-check** (after Phase 1): the contracts keep the registries' shape (no breaking change to
specs 001–004), add no dependency, and keep the player's files and behaviour unchanged (template.md
"Compatibility"). The gate still passes. The one recorded deviation stays the editor's own redraw.

## Project Structure

### Documentation (this feature)

```text
specs/005-editor-html-elements/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R10
├── data-model.md        # Phase 1: element file, element, instance, list, snapshot
├── quickstart.md        # Phase 1: how to validate each area
├── contracts/
│   ├── template.md          # engine/template.js, shared with the player
│   ├── editor-elements.md   # Editor.ui: load, mount, element({...}), guarantees
│   └── screen-baseline.md   # recorder, scenarios, recording and comparing
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
engine/
├── template.js          # NEW: Engine.html, Engine.raw, Engine.template.read / fetch (shared)
└── ui.js                # uses template.js; player redraw unchanged

editor/
├── index.html           # page shell (unchanged markup) + the one element list + Editor.ready
├── elements.js          # NEW: Editor.ui (load, mount, patch, events, part); the only markup builder
├── editor.css           # shared look only (tokens, controls, shell grid, breakpoints)
├── elements/            # NEW: one .html per visual element
│   ├── controls/        # row, raw-value, names, chips, chooser, …
│   ├── fields/          # condition field, calculation field, result lines, sentence
│   ├── seekers/         # seeker
│   ├── shell/           # document list, tabs, problems, test panel
│   ├── views/           # text, list, header, actions, map, card
│   ├── popups/          # pop-up stack, condition, calculation, steps
│   ├── flows/           # flow frame, steps per kind
│   └── workshop/        # shell, board, card, pins/…, picker, quest note, coach, celebration
├── app.js, flow.js, popups.js, seekers.js, …   # logic and wiring that stays; no markup
└── views/, flows/, screens/, workshop/          # purely visual .js files removed as their area moves

tests/
├── screens.js           # NEW: snapshot recorder
├── screens.test.js      # NEW: scenarios compared with the baseline
├── baseline/screens.json# NEW: recorded before each area moves
├── elements.test.js     # NEW: renderer guarantees (escaping, focus, keys, cleanup, failure)
├── rule.test.js         # NEW: no markup in editor .js; shrinking not-yet-moved list
└── frame.js             # awaits Editor.ready
```

**Structure Decision**: The existing layout is kept. The only new folders are `editor/elements/` (the
clarified location) and its subfolders, grouped by area so a screen is found by name (SC-004). The engine gains
one shared file. The player's `elements/` folder is untouched.

## Delivery

Each step is one shippable change (User Story 4). All gates must pass at the end of each.

| # | Area | Key changes | Baselines recorded first |
|---|---|---|---|
| 0 | Foundations | `engine/template.js`, `editor/elements.js`, `Editor.ready`, recorder, rule test (all 25 files on the not-yet-moved list), renderer tests | **All** scenarios, from the current editor |
| 1 | Shared parts | controls, fields, result lines, sentence, seekers | (from step 0) |
| 2 | Shell | document list and drafts, tabs, problems, test panel | (from step 0) |
| 3 | Views | text, list, header, actions, map, card | (from step 0) |
| 4 | Pop-ups and builders | pop-up stack, condition, calculation, steps | (from step 0) |
| 5 | Quick flows | flow frame, each kind's steps | (from step 0) |
| 6 | Workshop | shell, board, card, pins, picker, quests and coach, celebrations | (from step 0) |
| 7 | Clean-up | remove `Editor.h` and `Editor.fill`; empty list; slim CSS; GUIDE.md section "Editor elements" | — |

All baselines are recorded in step 0, before anything moves. Later steps then compare against the untouched
editor, not against a half-moved one.

## Risks

| Risk | Mitigation |
|---|---|
| Patching loses an input's state in a case the tests don't reach | Renderer tests for focus, selection, open select and details, and input-method composition (simulated). The manual typing check in quickstart §3 runs for every area. |
| Code keeps node references across redraws (as `Controls.raw` does today) | Rewritten as state in the element (`el.state`) plus a redraw. The rule test catches leftover `createElement` and `h(`. |
| Board with 200 cards slower to patch | Keyed patching; timing checks in `workshop-ui.test.js`. If needed, the board patches only cards whose data changed (memo by key). |
| Baseline too strict on harmless differences | The recorder ignores tags, classes and wrappers (screen-baseline.md). Re-recording is allowed only with a stated reason. |
| Startup waits for about 45 fetches | Fetched in parallel from the local server, as the player does with 18. Measured in step 0. If startup slows by more than 10%, `Editor.ui.load` caches the texts in memory for the session. |

## Complexity Tracking

| Deviation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| The editor has its own redraw (patch in place), separate from the player's whole-host redraw | FR-011 (never interrupt typing) and FR-019 (mount returns a Node so moved and unmoved code coexist). Clarified as Option C on 2026-12-28. | One shared redraw would force patching, props and nesting onto the player, which needs none of them. Replacing `innerHTML` and restoring focus loses the selection, input-method composition and open pickers. |
| New renderer module (`editor/elements.js`, about 250 lines) | Needed to turn templates into nodes with events, nested parts and patching. It replaces `Editor.h` and the node-building code in 26 files. | Keeping `Editor.h` violates Principle VI. A third-party library violates Principle I. |
