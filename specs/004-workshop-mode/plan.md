# Implementation Plan: Workshop Mode

**Branch**: `004-workshop-mode` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-workshop-mode/spec.md`

## Summary

Add **Workshop mode**, a second way into the editor built like a game, beside the unchanged advanced editor. The parts:

- **The board**: a corkboard of cards (one per document), laid out automatically, with string between connected cards. It pans and pinch-zooms, and a Stack view shows the same cards as a pile.
- **Writing on cards**: name and text are written on the card, and mechanics are added as pins, with sealed **Advanced** pins for whatever pins cannot show.
- **Quests**: a first chapter of 8 that builds the author's own game, each ending in **Try it**, then suggestions.
- **Soft-locked tools** in a per-browser **author profile**, with a writer's rank.
- **Game health** as a percentage, and quiet **badges**.

**Technical approach**:
- Workshop mode is a second root on the same editor page. Its code goes in `editor/workshop/`, and it shares `Editor.state`, `Editor.history` and the `Editor.app` operations, so both modes edit one copy of the game (R1).
- Its **screens are designed fresh**. Its **models are reused**: the engine, `Editor.refs`, the effect and condition converters, `writeDocument`. This follows the clarification and Principle III (R2).
- The layout, facts, health, quests, badges and pin reading are pure functions, testable without a page (R3, R5, R8–R10).
- The only stored state is the author profile in `localStorage`, allowed by constitution v1.3.1 (R11).

Details are in [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript (ES2022+), HTML5, CSS, as in features 001–003. CSS uses media queries at the same 1024 px switch, `prefers-reduced-motion`, `color-mix()`, `<dialog>` and `transform`.

**Primary Dependencies**: none (constitution). Browser APIs only: Pointer Events (pan and pinch), `<dialog>`, `localStorage` and the `storage` event, SVG for strings, and the existing File System Access API with the ZIP fallback.

**Storage**: the game's files, as before. New: `localStorage["editor-profile"]` (R11). Workshop mode writes no drafts (R7).

**Testing**: the browser test page (`tests/index.html`) and `tests/headless.ps1`, with five new suites (R16). The fixtures are `game-example/` and `tests/broken/` only.

**Target Platform**: phones at 360–430 CSS px with touch (primary); tablets and desktops (side sheet from 1024 px). Chrome and Edge get folder saving; every other browser, including phones, uses the ZIP fallback.

**Project Type**: a static browser application in three parts. This feature touches the **editor only**. The engine and the player are unchanged.

**Performance Goals**:
- With 200 documents:
  - a change is reflected on the board, the meter, the quests and the badges within 1 s (SC-004), on top of the existing 300 ms check debounce;
  - the layout and facts take under 50 ms;
  - pan and zoom keep up with the finger (a transform only, with no re-layout while moving).
- A flipped card opens in under 100 ms.

**Constraints**:
- Untouched files stay byte-identical (SC-005, pins guarantee 1).
- At 360 px: no sideways page scroll, and every target at least 44 × 44 px.
- Nothing hover-only.
- Reduced motion is respected.
- No sound.
- Workshop screens do not reuse the advanced editor's editing screens (FR-032).

**Scale/Scope**:
- About 20 new files in `editor/workshop/`: the shell, layout, board, card, picker, pins registry, 6 pin families, facts, health, quests, coach, badges, tools and tips, profile, celebrate, and CSS.
- Small changes to `app.js`, `schema.js`, `flow.js` and `index.html`.
- 5 new test suites.
- A GUIDE.md section.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Pre-research | Post-design |
|---|---|---|---|
| I. Maintainability First | No build or dependencies; boundaries kept; one-step extension; new files justified | ✅ Editor only; plain files | ✅ One folder, one namespace (`Editor.workshop`). A pin, a quest, a badge or a tool is one registration or one data entry. Every file is tied to a spec requirement in the structure below. The engine is untouched |
| II. Rich Experience, mobile first | Plain words; pick, don't type; never lose work; immediate feedback; phone first, 44 px, no hover-only; keyboard and accessibility | ✅ This feature exists for it | ✅ Phone layout designed first (R15). Names are picked in blanks, each showing where it is used before it is chosen (R6). Text is written to the document as typed, and undo is shared (R1). The meter and quests update after each check. Pan and zoom by touch, mouse and keys (R4). Kinds carry a symbol and a word, not only colour. `aria-live` praise, and reduced motion respected (R14) |
| III. Code Quality and Coherence | One implementation per concept; reuse the engine | ✅ | ✅ Effects and conditions go through `Editor.lines` and `Editor.condition` (no new parser). Graph, uses and warnings come from `Editor.refs`. File names follow one rule (`Editor.slugOf`, moved, not copied). Facts are one module feeding health, quests, badges and suggestions |
| IV. Tests | Browser suite; versioned fixtures; tests with the change | ✅ | ✅ Five suites (R16) on `game-example/` and `tests/broken/`, including a byte-identical pin round trip and the chapter built step by step |
| V. Files Are the Source of Truth | Nothing outside the files except drafts and the author profile; rewrite only on change | ✅ Profile under the v1.3.0 exception | ✅ The profile holds tool ids, quest ids, badge ids with game title and date, mode and view, and no game content (R11). This needed the **v1.3.1 PATCH**, which names quest ids in the profile list (done 2026-12-27). Quests, health, badges and layout are derived and never stored. Advanced pins are never rewritten. A flipped card is the open document, so the ask-before-dropping-comments rule applies. Workshop mode makes no drafts |

**Result**: PASS against constitution v1.3.1.

## Project Structure

### Documentation (this feature)

```text
specs/004-workshop-mode/
├── plan.md              # This file
├── research.md          # Phase 0: R1–R16
├── data-model.md        # Phase 1: Card, String, Layout, Pin, Simple condition, Tool, Facts, Health, Quest, Badge, Author profile
├── quickstart.md        # Phase 1: automated suites and a 14-step phone walkthrough
├── contracts/
│   ├── shell.md         # Editor.app additions, Editor.workshop, mode rules
│   ├── pins.md          # pin registry, guarantees, the first pins
│   └── progress.md      # facts, health, quests, badges, profile
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
editor/
├── workshop/                    # NEW: Workshop mode (Editor.workshop)
│   ├── workshop.js              # shell: top bar, mode switch, note, meter, drawer, onCheck wiring    FR-001–004
│   ├── layout.js                # pure: positions from the index (R3)                               FR-007
│   ├── board.js                 # board and strings, pan, pinch, zoom, Fit, Stack (R4)              FR-005,006,008,009,012
│   ├── card.js                  # writing side: name, text, pins, + Pin, How this works (R5)        FR-010,011,032,036
│   ├── picker.js                # blank picker sheet with New… (R6)                                 FR-035
│   ├── pins.js                  # pin registry, coverage, Advanced pins (R5)                        FR-033,034
│   ├── pins/
│   │   ├── game.js  paths.js  actions.js  locks.js  items.js  stats.js                              FR-033
│   ├── facts.js                 # pure: the derived snapshot (R8)                                   FR-015,022,025
│   ├── health.js                # pure: checks and percentage (R9)                                  FR-022–024
│   ├── quests.js                # chapter one, suggestions (R10)                                    FR-013–017
│   ├── coach.js                 # guidance bubble and outline on data-coach targets                FR-014
│   ├── badges.js                # badge definitions (pure)                                          FR-025,027
│   ├── tools.js                 # tool catalogue, lock table, How this works tips                   FR-010,019–021
│   ├── profile.js               # the author profile in localStorage (R11)                          FR-018,020
│   ├── celebrate.js             # stamp, praise, drawer slide; reduced motion (R14)                 FR-026
│   └── workshop.css             # phone first; the 1024 px switch (R15)                             FR-028,029
├── app.js                       # CHANGED: Editor.app.save/undo/redo/play(path)/newGame({workshop})/openFolder/openZip/onCheck/showMode;
│                                #          load() ends in the profile's mode
├── schema.js                    # CHANGED: Editor.slugOf (moved from flow.js)
├── flow.js                      # CHANGED: uses Editor.slugOf; Editor.flows.slugOf kept as an alias
├── index.html                   # CHANGED: #workshop root, a Workshop button in the advanced header, workshop scripts and CSS
└── editor.css                   # CHANGED: only the Workshop button

tests/
├── workshop-layout.test.js  pins.test.js  facts.test.js  profile.test.js  workshop-ui.test.js   # NEW
└── index.html                                                                                    # CHANGED: loads workshop scripts and suites

GUIDE.md                         # CHANGED: a "Workshop mode" section before "The editor" (renamed "The advanced editor")
```

**Structure Decision**: an editor-only change, in one new folder with a namespace of its own, the same way `editor/views/` and `editor/flows/` were added. Pin families get a subfolder because there are six, each small and self-contained, and more will come. The engine, the player and the advanced editor's screens are not modified. The changes to `app.js` only expose existing operations and add the mode switch.

## Implementation order (input to /speckit-tasks)

0. **Foundation**:
   - `Editor.slugOf` moved.
   - `Editor.app` additions (`onCheck`, `showMode`, `play(path)`, `newGame({workshop})`, `save`, `undo`, `redo`, `openFolder`, `openZip`).
   - `profile.js` and `tools.js` with their tests.
   - The `#workshop` root and the shell (top bar, mode switch, first-visit mode).
   - `workshop.css` base (phone first, 44 px, the 1024 px switch).
1. **US1, the board** (MVP part 1): `layout.js` with its tests, `board.js` (cards, strings, pan, pinch, zoom, Fit, Stack, highlight), problem marks, drafts as cards, and the flip to an empty writing side.
2. **US2, writing on cards** (MVP part 2):
   - `pins.js` with the coverage and Advanced pins, plus the round-trip tests;
   - the six pin families;
   - `card.js` (name, text, + Pin, How this works);
   - `picker.js` with New…;
   - + New card (kind and name).
3. **US3, quests** (MVP part 3): `facts.js` with its tests, `quests.js` (the chapter), `coach.js` with `data-coach` targets, the sticky note, Skip, and Try it through `play(path)`.
4. **US4, soft locks**: **+ New card** and **+ Pin** filtered by `tools.unlocked`, More tools… (Show me, I know this), the rank, Unlock everything and Start over.
5. **US5, health**: `health.js` with its tests, the meter and its list, and each check leading to its card.
6. **US6, badges**: `badges.js` with its tests, `celebrate.js`, and the drawer.
7. **US7, suggestions**: `quests.suggest`, and Not now.
8. **Polish**:
   - `workshop-ui.test.js` (360 px, 44 px, side sheet, mode switch keeps changes);
   - GUIDE.md;
   - the quickstart walkthrough on a phone, then on desktop;
   - SC-001 tried with one new writer.

## Complexity Tracking

No violations. The author profile is the one state kept outside the files. It is allowed by constitution v1.3.0 and clarified in v1.3.1, so that it may also hold the ids of quests done or skipped. Both amendments were made on 2026-12-27, for this feature.

| Decision | Why needed | Simpler alternative rejected because |
|---|---|---|
| ~20 new files in `editor/workshop/` | The clarification asks for fresh screens. Each file holds one concept, and the pure ones are testable alone | One `workshop.js` of over 2,000 lines would break "functions do one thing" and "readable by one person" (Principle I) |
| `Editor.slugOf` moved out of `flow.js` | Both modes must name files by one rule (Principle III) | Copying it into Workshop mode would create drift |

## Follow-up (2026-12-27, after implementation)

- **Tests**: 204 passed, 0 failed (`tests/headless.ps1`): the 164 earlier tests plus 40 new ones in `profile`, `workshop-layout`, `pins`, `facts` and `workshop-ui`. Layout and facts of a 200-document game are measured in `workshop-layout.test.js`; a pin edit at 200 documents in `workshop-ui.test.js` (SC-004).
- **Decisions made while building**:
  - Quests a game already satisfies when it is opened are shown as done but not recorded: only quests completed during a session count for the rank. Badges a game already meets are added to the drawer quietly, without the stamp.
  - Pin edits ask about `#` comments before writing (the advanced editor asks while typing), so declining writes nothing and leaves no half change in the history.
  - On a phone the advanced editor's switch to Workshop mode is in its ⋯ menu: a header button pushed the 360 × 640 layout test's first step off screen.
  - The Workshop round-trip check lives in `workshop-ui.test.js` rather than `roundtrip.test.js`, because it needs the editor in a frame.
- **Still to do by people**:
  - T057: the quickstart walkthrough on a real touch phone, then on desktop.
  - SC-001: one writer new to the engine finishes the first chapter on a phone without the guide (note the time).
  - SC-008: the owner's verdict on whether Workshop mode is quicker for everyday changes.
