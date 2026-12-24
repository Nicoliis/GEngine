---
description: "Task list for Condition Builder"
---

# Tasks: Condition Builder

**Input**: Design documents from `/specs/003-condition-builder/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: INCLUDED. Constitution Principle IV requires them. Within each story, write the tests first and see them fail.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: the user story the task belongs to (US1–US6)

## Ground rules

- No build step and no dependencies. Every new file has a purpose comment. Conditions are read only through `Engine.parseExpression`.
- Fixtures are only `game-example/files/` and `tests/broken/`. Never read, write or reference `Games/`.
- 44 × 44 CSS px controls, no sideways scroll at 360 px, nothing hover-only (constitution v1.2.0).
- Run `tests\headless.ps1` after every task.

---

## Phase 1: Setup

- [X] T001 Create `editor/screens/` and the placeholder files, each with its purpose comment:
  - `editor/condition.js`, `editor/calculation.js`, `editor/popups.js`, `editor/fields.js`;
  - `editor/screens/condition.js`, `editor/screens/calculation.js`, `editor/screens/steps.js`.

  Add their `<script>` tags to `editor/index.html` and `tests/index.html`, in this order: after `lines.js` come `condition.js`, `calculation.js`, `popups.js`, `fields.js` and `screens/*.js`, all before `flow.js`. Add `<dialog id="popup">` markup to `editor/index.html`.
- [X] T002 [P] Create the empty suites `tests/condition.test.js`, `tests/calculation.test.js`, `tests/steps.test.js` and `tests/popups.test.js`, and load them in `tests/index.html`. Add `tests/broken/cases/word-clash.md` (a document with id `nor`, named bare in a condition elsewhere in `tests/broken`).

**Checkpoint**: the 127 existing tests pass, and the pages load with no script errors.

---

## Phase 2: Foundational (blocking prerequisites)

**⚠️ CRITICAL**: no user story work begins until this phase is complete.

### Tests first

- [X] T003 [P] Add to `tests/engine.test.js`, per [contracts/engine-words.md](contracts/engine-words.md):
  - truth tables of `xor`, `nand` and `nor` over all four true/false combinations;
  - `a and b xor c` reads as `(a and b) xor c`, and `a xor b or c` as `(a xor b) or c`;
  - results are `true` or `false`;
  - `Engine.check` reports the `nor` document of `tests/broken/cases/word-clash.md` with the contract's message.

  Then regenerate `tests/baseline/check.json` with `tests/tools/capture-baseline.html` (only the new broken case may differ), and confirm `tests/check.test.js` passes.
- [X] T004 [P] Write `tests/condition.test.js`, per [data-model.md](data-model.md) and [contracts/builder.md](contracts/builder.md):
  - **Example game:** every condition in `game-example/files` (found with `Engine.walk`) reads as a tree, not text, and `write(read(t), t) === t`.
  - **Equivalence:** for 200 generated trees (up to four levels, every join and setting, every check kind), the engine's value of `write(tree)` equals `Editor.condition.evaluate(tree, truth)` for every assignment of true/false to the tree's checks. Each check is evaluated through a stub scope that answers from the assignment (SC-003).
  - **Restructuring:** `connect` on `[a, b, c]` with an `and` then an `or` gives `or[and[a, b], c]`. `wrap` and `unwrap` invert each other.
  - **Settings:** "none" writes `not (a or b or c)`; "not all" writes `not (a and b)`.
  - **Text:** broken text gives `{ t: "text", reason }`.
  - **Empty:** an empty root writes `undefined`.
- [X] T005 [P] Write `tests/calculation.test.js`:
  - `turn() % 2`, `caravan.meals - 5`, `1d20 + might` and `-2` read and write back identically;
  - for 100 generated calculations, the engine's value equals `Editor.calculation.evaluate` for random values;
  - `min(a, b)` gives a text calculation with a reason.
- [X] T006 [P] Write `tests/steps.test.js`:
  - `woods/clearing`'s nested branch reads into branch lines (two levels);
  - an unchanged list returns the same object, and unchanged entries keep their objects;
  - a changed amount inside `then` writes only that entry;
  - a new branch line writes `{ if, then, else }`.
- [X] T007 [P] Write `tests/popups.test.js`, in the editor frame:
  - opening three levels shows the trail "A › B › C";
  - Done on C hands its value to B's draft, with no document change;
  - Cancel on B discards B and C;
  - the outermost Done calls the field's `set` once and makes one undo entry;
  - Escape is Cancel;
  - leaving the document with a dirty stack asks first.

### Implementation

- [X] T008 Implement xor, nand and nor in `engine/expression.js`, per research R1: tokens, the loosest level `["or", "xor", "nand", "nor"]` (left-associative), boolean results. Add the clash notice to `engine/check.js`, through the walker's name events or a pass over document ids. T003 must pass.
- [X] T009 Update GUIDE.md §6 with a note marked as a **MAJOR change** to the file format (constitution Principle V): "MAJOR change: `xor`, `nand` and `nor` are now words of conditions. A document with one of these names can no longer be named in a condition, and the checker says so." Then list the three words with their meanings and the precedence, and the rename advice.
- [X] T010 Implement `editor/condition.js`, per research R2/R3 and the contract:
  - `read` through `Engine.parseExpression`, flattening `and`, `or` and `xor` chains, binary `nand` and `nor`, reading `not ( … )` and `not` before names, the check kinds of the data model, and the `remembered` rule;
  - `write`, with brackets for nested groups and `original` returned when the tree is unchanged;
  - `connect`, which rebuilds from the flat sequence with the engine's precedence;
  - `wrap`, `unwrap`, `setting`, `evaluate` and `sentence`.

  T004 must pass.
- [X] T011 [P] Implement `editor/calculation.js`, per research R4: read, write, evaluate and sentence. `+` and `×` chains are flattened; unary minus on a number is a negative number; functions give a text calculation. T005 must pass.
- [X] T012 Extend `editor/lines.js` with branch lines, per research R5:
  - `fromEffects` turns `{ if, then, else }` into `{ word: "if", condition, then, else }`, recursively;
  - `toEffects` writes them back, keeping unchanged entries as the same objects;
  - `short`, `complete` and `describe` handle branches.

  T006 must pass. The 002 lines tests stay green, apart from the branch now reading as a branch where it was a locked line; update that assertion.
- [X] T013 Implement `editor/popups.js`, per research R6 and the contract: `Editor.popup.open/depth/dirty/cancelAll`, a single `<dialog id="popup">`, the trail with earlier titles as buttons, Done and Cancel, Escape as Cancel, deep-copied drafts. Style it in `editor/editor.css`: full screen below 1024 px, a large dialog from 1024 px, 44 px controls.
- [X] T014 Implement `editor/fields.js`: `Editor.fields.condition/calculation/steps/number`, per the contract. Each is a one-line `<button>` with its sentence and an `aria-label`, opens its screen through `Editor.popup.open`, and calls `set` once on the outermost Done, only if the value changed. Add the stack guard to `editor/app.js`: opening another document with `Editor.popup.dirty` asks first, then `cancelAll`; closing or reloading the page with a dirty stack triggers the browser's leave warning (`beforeunload`). T007 must pass.
- [X] T015 [P] Extend `editor/words.js` with tree sentences, per research R9:
  - checks;
  - group settings ("all of", "any of", "none of", "not all of", "exactly one of", "not both", "neither … nor");
  - calculations.

  `Editor.words.condition(text)` uses `Editor.condition.read`. Add assertions to `tests/words.test.js`.

**Checkpoint**: the engine words, the models, branch lines, the pop-up stack and the fields are all tested and green, with the 002 suites still green.

---

## Phase 3: User Story 1 - Build a condition one check at a time (Priority: P1) 🎯 MVP

**Goal**: the condition screen with kinds, parts and sentences.

**Independent Test**: at 360 × 640, build "Coin is at least 2" and "met-peddler is not set" on an action, typing only the number. The file and play test agree (quickstart rows 1–2).

- [X] T016 [P] [US1] Add page tests to `tests/views.test.js`:
  - "+ Add a condition" lists every kind, grouped, each with a visible explanation, and each is reachable in at most two taps (SC-005);
  - choosing "larger than" offers sides (number, stat, item count, turn, runs, calculation), and a stat plus 4 reads "Voice is larger than 4";
  - "check a flag" offers the flag and is set / is not set;
  - changing the kind keeps the shared parts;
  - removing the last check reads "Always" and removes the key.
- [X] T017 [US1] Implement the check rows of `editor/screens/condition.js`, built from small named helpers (one for the kind list, one per part type, one for a row), each one screen or less (constitution III):
  - the kind button opens a grouped list of kinds (compare, flags, carrying, knowledge, places, earlier runs, this run, remembered values), each with its one-line explanation;
  - only the kind's parts are shown;
  - names open `Editor.seek(kind)`;
  - numbers are `Editor.fields.number`;
  - negation is a two-option choice;
  - each row shows its sentence;
  - changing the kind keeps the shared parts.
- [X] T018 [US1] Show the whole condition's sentence at the top of the condition screen, updated after every change. Add "+ Add a condition" at each level, with removal (✕) and moving (↑ ↓) for every row.

**Checkpoint**: single checks can be built on the condition screen.

---

## Phase 4: User Story 2 - Connect conditions and group them (Priority: P1)

**Goal**: connections, groups, settings and visible structure.

**Independent Test**: build "Coin is at least 2, and any of: carrying the pass, knowing the gate"; play test agrees for every combination (quickstart rows 3–5).

- [X] T019 [P] [US2] Add page tests to `tests/views.test.js`:
  - the connection button offers and / or / xor / nand / nor, each with words;
  - "Group with the next one" frames the first two;
  - "any of these" sets every inner connection to or;
  - "a and b or c" shows "a and b" framed;
  - "none of these" on three flags writes `not (flag(a) or flag(b) or flag(c))`;
  - a scripted run agrees for all combinations.
- [X] T020 [US2] Implement, as named helpers (connection button, group frame, group settings), each one screen or less (constitution III), in `editor/screens/condition.js`:
  - the connection buttons between rows (through `Editor.condition.connect`, redrawing the restructured tree);
  - groups as framed blocks with the setting button (all / any / none / not all) and "Ungroup";
  - "+ Add a group";
  - "Group with the next one" on every row;
  - moving into and out of a neighbouring group.

**Checkpoint**: any condition the engine can read, other than text conditions, can be built.

---

## Phase 5: User Story 3 - The same builder everywhere a condition is written (Priority: P1)

**Goal**: one-line condition fields in the Header view, the Actions view, the flows and the cards.

**Independent Test**: every kind of condition field in `game-example` opens the condition screen, and reads back identically (quickstart row 6).

- [X] T021 [P] [US3] Add page tests to `tests/views.test.js`:
  - the gate's Header shows "carrying the pass" and "not knowing the gate" as one-line fields;
  - the clearing's branch conditions are condition fields in the Actions view;
  - the item flow's "When can it be used?" step shows the one-line field, opens the screen, and Done returns to the step;
  - bread's card part "Usable if" opens the condition screen directly;
  - Cancel leaves the file unchanged.
- [X] T022 [US3] Replace condition controls with `Editor.fields.condition` in:
  - `editor/views/header.js`: condition-role keys, no dice;
  - `editor/views/actions.js`: action "Only if" (no dice) and branch conditions (dice allowed);
  - `editor/flow.js`: `common.lines` with `condition: true`.

  Remove 002's `needs` line UI from `editor/lines.js`, keeping the converter functions that the tests use, or removing them if nothing uses them.
- [X] T023 [US3] In `editor/views/card.js`, open the condition screen directly for condition parts, writing through the same single-write path as the fields.

**Checkpoint**: every condition is edited through one screen.

---

## Phase 6: User Story 4 - Nothing is lost: text when the builder cannot say it (Priority: P2)

**Goal**: text conditions with a reason; "Edit as text" both ways.

**Independent Test**: a broken condition shows as text with its reason; saving changes nothing (quickstart row 11).

- [X] T024 [P] [US4] Add to `tests/condition.test.js` and `tests/views.test.js`:
  - a `tests/broken` condition opens as text with the parse reason;
  - "Edit as text" then back, with no change, leaves the tree and the file unchanged;
  - an untouched document saves byte-identical (SC-004).
- [X] T025 [US4] In `editor/screens/condition.js`, show a text condition as an editable text box with its reason, and offer "Edit as text" / "Show as checks". Going back is offered whenever the text reads as a tree, and the text box shows any parse problem live.

**Checkpoint**: no condition can be lost or reformatted by the builder.

---

## Phase 7: User Story 5 - Calculations and lists of steps get their own construction screens too (Priority: P2)

**Goal**: the calculation and steps screens, number fields with variables, and the variable discovery pop-up.

**Independent Test**: change `turn() % 2 = 0` through the condition and calculation screens, and a place's "each time the player enters" through the steps screen; the files and play test agree (quickstart rows 7–10).

- [X] T026 [P] [US5] Add page tests to `tests/views.test.js`:
  - `game.md`'s every-turn condition opens with the left side as a calculation (turn, remainder, 2);
  - bread's "When used" opens the steps screen, with 3 as an inline number;
  - "use a variable instead" opens the variable pop-up with stats, item counts, turn, runs, remembered values and "a calculation…";
  - the stack Steps › Only if › Calculation with a Cancel at "Only if" keeps nothing from the cancelled levels;
  - Done, Done makes one undo entry.
- [X] T027 [US5] Implement `editor/screens/calculation.js`: values and operators in order, brackets as groups, values as number fields or variable buttons, "Edit as text", and the sentence. Connect it to comparison sides ("a calculation") in `editor/screens/condition.js`.
- [X] T028 [US5] Implement `editor/screens/steps.js`: 002's line editor inside the pop-up, with branch lines (a condition field plus nested then/else step lists), amounts as `Editor.fields.number` (a calculation field when the amount is not a plain number), and "Edit as text" (the list as YAML through `Editor.writeValue` and `readValue`).
- [X] T029 [US5] Replace step-list editors with `Editor.fields.steps` in `editor/views/actions.js` ("What it does" and every `on-*` list) and in `editor/flow.js` (`common.lines` for effects). Make card step parts open the steps screen directly in `editor/views/card.js`.
  - *Done for the flows and the cards. In the Actions view, each step is shown as its sentence. Tapping it opens that step's detail in a pop-up, built with the detailed view's own controls, so every verb and the stat-seeker still work. Branches keep their shape: a condition field, then their "then" and "else" steps as sentences. The `data-trail` spots stay on each row.*
- [X] T030 [P] [US5] Add `value` entities to `editor/refs.js` (from `let` keys and scene `as`, with the uses `keeps` and `checks`), with a test in `tests/refs.test.js`.
- [X] T031 [US5] Extend `editor/seekers.js`:
  - "Create the stat/item/place/lore *name*" queues through the 002 flow runner, or makes a draft when no flow is running;
  - a new `variable` kind lists stats, item counts, turn, runs, remembered values and "a calculation…", with descriptions and uses, and "New variable" for a stat (queued) or a remembered value. A remembered value asks for its name, then where it is first kept (a place's "each time the player enters" or an action, chosen from a list). It writes `let: { name: … }` there, recorded with the field's change as one undo entry (FR-020);
  - every discovery pop-up (names and variables) lists the most recently used entries first, reusing `Editor.lines.used` and `namesOf`. Add a test in `tests/views.test.js` (FR-001d).

**Checkpoint**: every field that produces behaviour opens its own construction screen.

---

## Phase 8: User Story 6 - Explore and learn the possibilities (Priority: P3)

- [X] T032 [P] [US6] Add to `tests/views.test.js`: every kind and every connection shows a visible explanation (not only a `title`), and the whole condition's sentence changes after each edit.
- [X] T033 [US6] Review the explanations in `editor/screens/condition.js` and the kinds list: each kind and connection has a one-line example in plain words ("Voice is larger than 4", "exactly one of: …").

---

## Phase 9: Polish & cross-cutting concerns

- [X] T034 Update the feature 002 suites (`tests/views.test.js`, `tests/flows.test.js`, `tests/layout.test.js`) where inline lines became fields. Measure the example item's taps and the one-value fix again with the pop-ups in place. Then revise feature 002's SC-001 and SC-002 in `specs/002-sharp-quick-editor/spec.md` to the measured counts, with a note "revised by spec 003 (construction pop-ups)", and make 002's tests assert the revised numbers (spec Assumption).
- [X] T035 [P] Add to `tests/layout.test.js`: at 360 × 640, a condition nested four levels deep on the condition screen, the calculation screen and the variable pop-up all show no sideways scroll and keep every control at least 44 × 44 (SC-006). Extend the accessible-name test to every pop-up screen.
- [X] T036 [P] Update GUIDE.md's editor section: one-line fields that open pop-ups; the condition, calculation and steps screens; variables; Done and Cancel with stacked pop-ups.
- [X] T037 Performance on a real clock (a temporary page, deleted after): a pop-up opening and redrawing in under 100 ms, and a four-level condition reading and writing in under 5 ms.
- [X] T038 Clean-up (no dead code, no `console.log`, purpose comments, and no function longer than one screen without a one-line justification, constitution III), then the final check: every suite green; quickstart rows 1–11 at 360 × 640, plus the hands-on check of quickstart §3 (SC-007) when someone is available; `git status` shows changes only in `engine/`, `editor/`, `tests/`, `GUIDE.md` and `specs/`.

---

## Dependencies & Execution Order

- **Setup** → **Foundational** (T003–T007 before their implementations; T008 → T009; T010 → T011, T012 can follow in parallel; T013 → T014) → stories.
- **US1** (T016–T018) → **US2** (T019–T020), since both edit `screens/condition.js` → **US3** (T021–T023).
- **US4** after US1.
- **US5** after T013 and T014 (T027 needs the condition screen; T030 is independent).
- **US6** after US2.
- **Polish** last.

## Parallel Examples

- **Phase 2 tests**: T003, T004, T005, T006 and T007 together.
- **Phase 2 implementation**: T008, then T009, as one stream; T010, then T011 and T012, as another; T013, then T014, as a third; T015 alongside.
- **US5**: T030 alongside T027 and T028.

## Implementation Strategy

1. **MVP** = Phases 1–4 plus Phase 5: the condition screen with connections and groups, used everywhere.
2. Then US4 (text safety), US5 (calculations and steps), US6 (explanations), Polish.
3. **Stop and check** after the MVP: quickstart rows 1–6, and every suite green.
