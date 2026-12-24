# Implementation Plan: Condition Builder

**Branch**: `003-condition-builder` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-condition-builder/spec.md`

## Summary

Every field that produces logic opens its own construction pop-up:
- conditions (checks, connections and/or/xor/nand/nor, groups with all/any/none/not-all settings);
- calculated amounts;
- lists of steps.

The field itself shows only plain words. Numbers stay inline, and "use a variable instead" opens a variable discovery pop-up.

**Technical approach**:
- **Engine:** gains xor, nand and nor at the `or` level (research R1).
- **Models:** conditions and calculations are trees read through `Engine.parseExpression` and written back only when changed (R2–R4). Mixing connections restructures into homogeneous groups, so the screen shows exactly what the engine reads.
- **Steps:** feature 002's lines gain branch lines (R5).
- **Pop-ups:** one stack in a single dialog gives a shared trail, Done and Cancel; only the outermost Done writes to the document (R6).
- **Names and variables:** the seekers become the discovery pop-ups, plus a new "variable" kind (R7).
- **Fields:** one-line fields replace inline editors in the detailed views, the flows and the cards (R8).

## Technical Context

**Language/Version**: JavaScript (ES2022+), HTML5, CSS (as features 001 and 002).

**Primary Dependencies**: none (constitution I).

**Storage**: the game's files only. Pop-up drafts are in memory.

**Testing**: the browser test page and `tests/headless.ps1`, with new suites (R10).

**Target Platform**: phones at 360–430 px with touch first; desktop from 1024 px (constitution v1.2.0).

**Project Type**: static browser application. This feature touches the engine (one file, plus a checker notice), the editor and the tests.

**Performance Goals**: a pop-up opens, and redraws after a change, in under 100 ms; a condition of four levels reads and writes in under 5 ms.

**Constraints**:
- Untouched conditions, calculations and lists are byte-identical (FR-015).
- The engine and the builder agree on every true/false combination (FR-017).
- 44 px controls and no sideways scroll at 360 px with four levels of nesting.

**Scale/Scope**:
- 3 construction screens, 1 pop-up stack, 4 field kinds.
- 2 new models plus the extended lines.
- 1 engine change.
- About 9 new editor files and 6 new or extended test suites.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Pre-research | Post-design |
|---|---|---|---|
| I. Maintainability | No build or dependencies; boundaries; justified files | ✅ | ✅ The engine change is confined to `expression.js` (page-free). Each screen is its own file, as views and flows are. The models carry no page code |
| II. Experience, mobile first | Plain words; pick, don't type; never lose work; phone first; accessible | ✅ This feature exists for it | ✅ Sentences everywhere; every kind and connection explained; Cancel never touches the file; one undo per stack; full-screen pop-up below 1024 px; 44 px |
| III. Coherence | One concept, one implementation; reuse the engine | ✅ | ✅ Conditions are read only through `Engine.parseExpression`. Discovery reuses `Editor.seek`. Steps reuse 002's lines. One pop-up stack serves all three screens |
| IV. Tests | Browser suite; versioned fixtures; tests with the change | ✅ | ✅ Truth-table equivalence over generated trees; round trips over `game-example/files`; stack semantics; layout at 360 px |
| V. Files are the source of truth | Rewrite only on change; format changes documented and old forms reported | ⚠️ The format grows by three words | ✅ Adding the words can break a game with a document named `xor`, `nand` or `nor`, so it is treated as a breaking change. GUIDE.md §6 carries a note marked as a **MAJOR change** (T009), and the checker reports clashing document ids in plain words (R1), as Principle V requires. Nothing untouched is rewritten |

**Result**: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/003-condition-builder/
├── plan.md, research.md (R1–R10), data-model.md, quickstart.md
├── contracts/
│   ├── engine-words.md    xor / nand / nor
│   └── builder.md         models, fields, pop-up stack, screens
├── checklists/requirements.md
└── tasks.md               (/speckit-tasks)
```

### Source Code

```text
engine/
├── expression.js        CHANGED: xor, nand, nor (tokens, loosest level, boolean results)
└── check.js             CHANGED: notice for document ids xor / nand / nor

editor/
├── condition.js         NEW: condition tree read/write/connect/wrap/unwrap/setting/evaluate/sentence
├── calculation.js       NEW: calculation tree read/write/evaluate/sentence
├── lines.js             CHANGED: branch lines in fromEffects/toEffects; amount parts as number or calculation
├── popups.js            NEW: Editor.popup stack in one <dialog id="popup">, trail, Done/Cancel
├── fields.js            NEW: Editor.fields.condition / calculation / steps / number
├── screens/condition.js   NEW: the condition screen
├── screens/calculation.js NEW: the calculation screen
├── screens/steps.js       NEW: the steps screen
├── seekers.js           CHANGED: "create" for stat/item/place/lore; new "variable" kind
├── refs.js              CHANGED: "value" entities (let keys, scene "as")
├── words.js             CHANGED: sentences for trees (groups, xor/nand/nor, calculations)
├── views/header.js      CHANGED: condition keys → condition fields
├── views/actions.js     CHANGED: "Only if" → condition field; "What it does" and on-* lists → steps fields
├── flow.js              CHANGED: common.lines → condition / steps fields
├── views/card.js        CHANGED: condition and step parts open their pop-up directly
├── app.js               CHANGED: ask before leaving with a dirty pop-up stack
├── index.html, editor.css CHANGED: popup dialog, screens, fields

tests/
├── condition.test.js, calculation.test.js, steps.test.js, popups.test.js   NEW
├── engine.test.js, layout.test.js, views.test.js, flows.test.js            CHANGED
└── broken/cases/word-clash.md                                              NEW (a document named "nor")

GUIDE.md                 CHANGED: §6 new words (marked as a file-format change); the editor section (pop-ups)
```

**Structure Decision**: a new `editor/screens/` folder holds the three construction screens, mirroring `views/` and `flows/`. The models sit at the top of `editor/` with the other models (`lines.js`, `summary.js`).

## Implementation order (input to /speckit-tasks)

0. **Engine words**: xor, nand, nor, with truth-table tests, the checker notice and GUIDE §6.
1. **Models**: condition and calculation trees, with equivalence and round-trip tests; branch lines in `lines.js`.
2. **Pop-up stack and fields**: `popups.js` and `fields.js`, with stack tests.
3. **US1–US2**: the condition screen (kinds, parts, sentences, connections, groups, settings).
4. **US3**: condition fields everywhere (header, actions, flows, cards).
5. **US4**: text conditions and "Edit as text".
6. **US5**: the calculation and steps screens, number fields with variables, the variable discovery pop-up and `value` entities.
7. **US6**: explanations, the sentence everywhere.
8. **Polish**: update feature 002's suites and record the new tap counts; layout at four levels; GUIDE editor section; performance; accessibility.

## Complexity Tracking

No violations. The file-format addition is documented, and old forms are reported as Principle V requires (see the Constitution Check).
