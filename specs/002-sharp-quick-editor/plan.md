# Implementation Plan: Sharp & Quick Editor

**Branch**: `002-sharp-quick-editor` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-sharp-quick-editor/spec.md`

## Summary

Make building and editing game elements a short run of one-question screens, mobile first. The parts:

- **Flows**: one-question step screens with Back and Next, a growing summary sentence, and options to tap instead of empty fields.
- **Effect and condition lines**: built from deterministic parts instead of free text.
- **Cards**: a summary card opens first for every existing document, and tapping a part edits just that step.
- **Supporting pieces**: drafts that survive reloads, a queue for elements named on the spot, and undo/redo.
- **Layout**: a single-column phone layout below 1024 px, with 44 px touch targets everywhere.

**Technical approach**:
- Flows are declarative step lists (`editor/flows/*.js`) shown by one runner (`editor/flow.js`). Each step reads and writes the same document object as the 001 views, so the 001 file-safety rules hold.
- A small lossless converter (`editor/lines.js`) maps lines to and from the engine's effect and condition forms.
- Summaries and cards come from the same step definitions (`editor/summary.js`, `editor/views/card.js`).
- Undo stores document snapshots (`editor/history.js`), and drafts sit in `localStorage` (`editor/drafts.js`).

Details are in [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript (ES2022+), HTML5, CSS (media queries, not container queries; `light-dark()`, `color-mix()`, `dialog`), as in feature 001.

**Primary Dependencies**: none (constitution). Browser APIs only: `<dialog>`, `localStorage`, `structuredClone`, `visualViewport`, and the File System Access API with the ZIP fallback from 001.

**Storage**: the game's files, as before. New: drafts in `localStorage` (research R5) and the undo history in memory.

**Testing**: the 001 browser test page plus new suites (research R11); `tests/headless.ps1`.

**Target Platform**: phones at 360–430 CSS px with touch (primary); tablets and desktops (desktop layout from 1024 px). Chrome and Edge get folder saving; other browsers, including phones, use the ZIP fallback.

**Project Type**: a static browser application in three parts. This feature touches the editor only; the engine and player are unchanged.

**Performance Goals**: a step screen or card shows in under 100 ms. An undo or redo applies in under 100 ms. The 001 target (refresh under 0.5 s at 200+ documents) still holds.

**Constraints**:
- Files byte-identical when untouched (FR-021, SC-007, SC-009).
- Every control at least 44 × 44 CSS px, and no sideways scroll at 360 px.
- No step screen scrolls the page at 360 × 640.
- No free-text parsing (clarification 8).

**Scale/Scope**:
- 9 flows: 8 document types plus actions.
- About 14 new editor files: the runner, 9 flow definitions, lines, summary, history, drafts and the card view.
- CSS restructuring for the single-column layout.
- 5 new test suites.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Pre-research | Post-design |
|---|---|---|---|
| I. Maintainability First | No build or dependencies; boundaries kept; one-step extension; new files justified | ✅ Editor only; plain files | ✅ One flow per file, registered like views. One runner for all flows. The engine is untouched |
| II. Rich Experience, mobile first | Plain words; pick, don't type; never lose work; immediate feedback; phone first, 44 px, no hover-only; keyboard and accessibility | ✅ This feature exists for it | ✅ Drafts and undo for never losing work. Summary in plain words. Phone layout below 1024 px. 44 px global minimum. Enter = Next, Tab between parts. Dialog panels |
| III. Code Quality and Coherence | One implementation per concept; reuse the engine | ✅ | ✅ Steps reuse `Editor.words`, `Editor.refs`, `Engine.schema`, `Engine.parseExpression`, `Engine.walk`. The card and the flow share the step `part()`. Lines are one converter |
| IV. Tests | Browser suite; fixtures versioned; tests with the change | ✅ | ✅ Five new suites (R11), on `game-example` and `tests/broken` only |
| V. Files Are the Source of Truth | Nothing kept outside the files except drafts (v1.2.0); rewrite only on change | ✅ Drafts fall under the v1.2.0 exception | ✅ Drafts: per game, never saved, zipped, checked, indexed or played, removed when finished or discarded (R5). The undo history is in memory and derived from file contents |

**Result**: PASS against constitution v1.2.0. The drafts design was the reason for the v1.2.0 amendment of Principle V.

## Project Structure

### Documentation (this feature)

```text
specs/002-sharp-quick-editor/
├── plan.md              # This file
├── research.md          # Phase 0: R1–R11
├── data-model.md        # Phase 1: Flow, Step, Line, Summary part, Draft, Runner, Change
├── quickstart.md        # Phase 1: automated suites and a 12-step phone walkthrough
├── contracts/
│   ├── flows.md         # registry, runner, card, summary
│   ├── lines.md         # effect and condition ↔ line converter and editor
│   └── history-drafts.md
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
editor/
├── flow.js              # NEW: Editor.flows registry and Editor.flow runner (step screens, queue, Back/Skip/Next)
├── flows/               # NEW: one declarative flow per type
│   ├── item.js  location.js  scene.js  stat.js  lore.js  page.js  list.js  game.js  action.js
├── lines.js             # NEW: Editor.lines (lossless converter + line editor control)
├── summary.js           # NEW: Editor.summary (parts from steps, "Also:" lines via Engine.walk)
├── history.js           # NEW: Editor.history (snapshot undo and redo)
├── drafts.js            # NEW: Editor.drafts (localStorage per game)
├── views/card.js        # NEW: the card view, first for every document but lists
├── views/header.js      # CHANGED: choice keys as segmented buttons; tighter
├── views/actions.js     # CHANGED: density; plain effects shown as lines where expressible
├── app.js               # CHANGED: card-first opening, + New → flow, New game → game flow, Undo/Redo,
│                        #          panels below 1024 px, drafts in the list
├── index.html           # CHANGED: header buttons (☰, ⚠, Undo, Redo), panels; the New dialog removed
└── editor.css           # CHANGED: one switch at 1024 px, 44 px minimum, step screen layout, density

tests/
├── flows.test.js  lines.test.js  summary.test.js  history.test.js  layout.test.js   # NEW
└── views.test.js, index.html                                                        # CHANGED

GUIDE.md                 # CHANGED: the editor section (flows, cards, lines, undo, phone layout)
```

**Structure Decision**: the editor-only change keeps 001's layout. Flows get their own folder because there are nine of them, and each is small and self-contained, mirroring `editor/views/`. The engine and the player are not modified.

## Implementation order (input to /speckit-tasks)

0. **Foundation**: `lines.js` with its round-trip tests, `history.js`, `drafts.js` and `summary.js` (pure parts), and the runner skeleton with step screens and layout CSS (the 1024 px switch, 44 px, sticky bottom bar).
1. **US1**: the item flow end to end, the queue and inline creation, and drafts (MVP).
2. **US2**: the location, scene, stat, lore, page, list, game and action flows.
3. **US3**: the card view, card-first opening, and editing one step from the card.
4. **US4**: density and segmented buttons in the 001 views; phone panels.
5. **US5**: the line editor polish (Tab between parts, keeping parts when the word changes). The converter itself lands in step 0.
6. **Polish**: Undo/Redo controls and labels, GUIDE.md, the layout suite, the quickstart walkthrough.

## Complexity Tracking

No violations. Drafts in the browser, the one deviation found during planning, are now allowed by constitution v1.2.0 (Principle V, "Unfinished elements"), within the limits research R5 already follows.
