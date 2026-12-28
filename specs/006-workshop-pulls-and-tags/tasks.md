---
description: "Task list for Pulls, Tags and Kept Values in Workshop Mode"
---

# Tasks: Pulls, Tags and Kept Values in Workshop Mode

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: required (constitution IV: new engine behaviour and new editor views ship with tests).

**Organization**: by user story. US1 Tags, US2 Pull and name it, US3 Use what was pulled, US4 Values of its own,
US5 Quests.

## Conventions

- Pins follow `editor/workshop/pins.js` (`register({ id, fits, tool, label, explain, single, find, draft })`); a pin
  owns only the keys it claims and writes through `helpers.write(ctx, fn)` (one undo entry).
- Every new visual piece is an element in `editor/elements/workshop/`, listed in `editor/element-list.js`; no
  editor `.js` builds markup (tests/rule.test.js).
- "Gate" at the end of each phase: `powershell -ExecutionPolicy Bypass -File tests\headless.ps1` passes except the
  5 known phone-width checks (same sizes as before), and all screen baselines match.

---

## Phase 1: Setup

- [X] T001 Add the two tools to `editor/workshop/tools.js`: `{ id: "tags-pulls", label: "Tags and pulling", explain: "Tags on cards, and pulling one or more of them into a name each run.", quest: "t-pulls" }` and `{ id: "values", label: "Values", explain: "Numbers and words a card carries, used by its own checks and results.", quest: "t-values" }`.
- [X] T002 Create `editor/workshop/pins/pulls.js` (empty registrations for now) and `editor/workshop/stored.js`, and add both `<script>` tags in `editor/index.html` (after `workshop/pins/stats.js`) and `tests/index.html` (same place).

---

## Phase 2: Foundational (blocking)

- [X] T003 Engine (contracts/engine-tag-pull.md): in `engine/run.js` `bagRequest`, when the first argument is a `tag=` argument, return `name: ""` and include it in `tags`; in `bag(name, ctx)`, with an empty name and tags, return `this.library.everything(tags)`; unique draws remember the tag set under `#tags:<tags joined by ,>`.
- [X] T004 Engine: add `everything(tags)` to `engine/library.js`: `{ key: "#tags:…", entries: [{ value, doc }] }` for every document except `game.md` and folder index documents, in path order (same entry shape as `folderBag`).
- [X] T005 Checker: in `engine/check.js`, a draw whose first argument is a `tag=` is not an unknown bag; report `Nothing in the game is tagged "<tag>" to draw from.` when no document carries all its tags.
- [X] T006 Index of references: in `editor/refs.js`, resolve a tag-only draw to `library.everything(tags)` and name its pile node `Everything tagged <tags>`; the bag entity is keyed `#tags:<tags>`.
- [X] T007 [P] Tests in `tests/engine.test.js`: a tag-only draw gives only tagged documents; unique never repeats in a run; `all(tag=…)` gives all in path order; a folder draw with tags is unchanged; seeded runs of `game-example` are unchanged; ten seeds of a unique pull from four tagged documents meet at least three different ones (SC-003).
- [X] T008 [P] Tests in `tests/check.test.js`: a tag-only draw with matching documents reports nothing; one with none reports the plain-words problem; the existing baseline (`tests/baseline/check.json`) still matches.
- [X] T009 Stored names (contracts/workshop-pins.md): implement `Editor.workshop.stored` in `editor/workshop/stored.js`: `read(value)` → pull `{ how, count, from }` or null (via `Engine.parseCommand`, only the forms of data-model "Pull"); `write(pull)` → command text; `list(docs, library)`; `ref(stored, fromCard)`; `forKind(kind, fromCard)`; `numbers(fromCard)`. Reserved names: `Engine.schema` keys of the card's kind and `name`, `type`, `step`, `tags`, `available`.

**Checkpoint**: the engine reads tag-only pulls; stored names are worked out. Gate.

---

## Phase 3: User Story 1 - Tag my cards (P1) 🎯 MVP

- [X] T010 [P] [US1] Element `editor/elements/workshop/tags-blank.html`: chips (`<span class="ws-chip">word <button aria-label="Remove the tag word">✕</button></span>`) and `+ tag`; props `{ tags, add(), remove(i) }`; 44 px targets.
- [X] T011 [US1] Picker kind `tag` in `editor/workshop/picker.js` and `editor/elements/workshop/picker.html`: the game's tags (from `facts.tags`), each "word (n)", most used spelling first; "New tag…" makes one.
  - *Done note*: the picker takes a caller's own choices (`items`, `word`, `create`), so tags, folders, lists and value names use the same sheet.
- [X] T012 [US1] Pin `tags` in `editor/workshop/pins/pulls.js` (fits every kind but game, tool `tags-pulls`, single): claims `tags`; reads a comma text or a list; writes back in the same form; the last tag removed deletes the key; a command or `{{` value is left to Advanced.
- [X] T013 [US1] Register `tags-blank` and the pin part kind `tags` in `editor/elements/workshop/pin.html` and `editor/element-list.js`.
- [X] T014 [P] [US1] Tests in `tests/pulls.test.js`: add/remove tags keep form and order; `Night`/`night` are one tag; unchanged documents are written back byte for byte.

**Checkpoint**: US1 works alone. Gate.

---

## Phase 4: User Story 2 - Pull something and name it (P1)

- [X] T015 [P] [US2] Element `editor/elements/workshop/source-blank.html`: shows "elements tagged foe, night", "the folder enemies" or "the list names"; a tap opens the picker kind `source`.
- [X] T016 [US2] Picker kind `source` in `editor/workshop/picker.js` and its element: three sections — Tags (multi-select of the game's tags, optional "only in the folder …"), Folders, Lists — each choice shows how many it can pull.
  - *Done note*: the source blank opens a short menu (elements with a tag…, …and also tagged…, only in a folder…, from the whole game, a folder…, a list…), each step using the picker; no separate three-section sheet was needed.
- [X] T017 [US2] Pin `pull` in `editor/workshop/pins/pulls.js` (fits every kind, tool `tags-pulls`, not single): one instance per key read by `stored.read`; parts: *Pull* [choice: one · one, never twice · some · some, never twice · all] [number when some] *of* [source] *, store into* [text]; a note part "n can be pulled" or the plain-words warning; renaming moves the key in place; ✕ removes it; draft starts with how = one-unique, source empty, name empty.
- [X] T018 [US2] Validation in the pull pin: empty, reserved or taken names (stats, documents, game values, other stored names) and empty or too small sources, as notes in plain words (data-model "Pull").
- [X] T019 [US2] Advanced pins: in `editor/workshop/pins.js` `of`, keys claimed by `pull` are no longer turned into Advanced pins (they are claimed); confirm other command values stay Advanced.
  - *Done note*: nothing to change in `pins.js`: keys a pin claims are never Advanced, so claiming the pull's key is enough.
- [X] T020 [P] [US2] Tests in `tests/pulls.test.js`: every how × source writes a command the engine reads and opens again as the same pin; `game-example` header draws open as pins or stay Advanced as contracts say; the store-into warnings.

**Checkpoint**: US2 works. Gate.

---

## Phase 5: User Story 4 - Values of a card, used by itself (P1)

- [X] T021 [P] [US4] Element `editor/elements/workshop/values-blank.html`: rows *name is value* with ✕, and `+ value`; name chosen through the picker kind `value-name` (names used by cards of the same kind first, or new), value typed as a number or a word.
- [X] T022 [US4] Pin `values` in `editor/workshop/pins/pulls.js` (fits every kind but game, tool `values`, single): claims the keys of research R4; refuses reserved and claimed names with a plain-words note.
- [X] T023 [US4] Term kind `remembered` in `editor/workshop/pins.js` (`TERM_KINDS`, `termDone`), so sides with value names are simple checks; in `editor/workshop/card.js` `TERM_NEW` and `termMenu` add "+ a value" (when `stored.numbers(card)` is not empty).
- [X] T024 [P] [US4] Element `editor/elements/workshop/value-blank.html`: a number box or a chosen value ("its price", "foe's strength") with a button to switch; used by `amount.html` for `remembered` terms and by `results.html` for amounts.
- [X] T025 [US4] Result amounts in `editor/elements/workshop/results.html`: add, take away and set use `value-blank` (a number or a value) instead of `number-blank`; `completeLine` in `editor/workshop/card.js` accepts a value name.
- [X] T026 [P] [US4] Tests in `tests/pulls.test.js`: a card with `price: 4` shows a Values pin; `coin >= price` and an amount `price` open as pins (not Advanced) and write back unchanged; reserved names refused.

**Checkpoint**: US4 works. Gate.

---

## Phase 6: User Story 3 - Use what was pulled (P1)

- [X] T027 [US3] Picker: kinds place, item, lore and scene add a "Pulled" section from `stored.forKind(kind, card)`; choosing one gives `{ name: "{{ref}}" }`; `card.display` shows "foe (pulled)" for a `{{…}}` name.
- [X] T028 [US3] Pulled values in sums and checks: `stored.numbers(card)` includes "foe's strength" (`foe.strength`) when every candidate carries `strength` as a number; offered by the value picker of T023/T024.
- [X] T029 [P] [US3] Element `editor/elements/workshop/insert-menu.html` and a "+ Insert" button in `editor/elements/workshop/card-face.html`: lists stored names and pulled values; inserts `{{ref}}` at the text's cursor and saves as typing does.
  - *Done note*: + Insert reuses `workshop/menu` (its options are the stored names and values), so no `insert-menu` element was needed.
- [X] T030 [US3] Unknown references: a blank or term whose `{{name}}`/value is not given by any stored name or own value shows "not found" (in `name-blank.html`, `value-blank.html`); facts list them so Workshop's health ("no problems") counts them (FR-012).
  - *Done note*: name blanks and value blanks say "(not found)"; `facts.unknownRefs` adds them to the problems the health counts.
- [X] T031 [P] [US3] Tests in `tests/pulls.test.js` and `tests/workshop-ui.test.js`: pickers offer a stored name only for its kind and only when it holds one; "foe's strength" only when every candidate has it; + Insert writes `{{foe}}`; a removed pull shows "not found".

**Checkpoint**: US3 works. Gate.

---

## Phase 7: User Story 5 - Quests (P2)

- [X] T032 [US5] Facts in `editor/workshop/facts.js`: `tags` (normalised tag → element keys), `pulls` (with card and source), `uses` (stored names and own values read in text, name blanks, conditions and amounts).
- [X] T033 [US5] Quest `t-pulls` "Let chance decide who you meet" in `editor/workshop/quests.js`: steps (make two cards of one kind · tag them alike · on the game card, Pull from… those tagged, store into a name · use the name with + Insert in a place's text); done when two elements share a tag, a pull draws from that tag into a name and the name is used; unlocks `tags-pulls`; `tryAt` the card using it.
- [X] T034 [US5] Quest `t-values` "Give something a price": steps (pin Values on a card, add price · make its check or result read "its price"); done when a card has a value read by its own check or result; unlocks `values`.
- [X] T035 [P] [US5] Tests in `tests/pulls.test.js`: both quests are not done on `game-example`, done after the files are changed as their steps say, and unlock their tools.

**Checkpoint**: US5 works. Gate.

---

## Phase 8: Polish & Cross-Cutting

- [X] T036 Board and stack: a tag-only pull draws a string to its pile ("Everything tagged foe") through the refs change of T006; check `editor/workshop/layout.js` handles the `#tags:` pile key.
- [X] T037 Screen scenarios in `tests/screens.test.js` for a card with Tags, Pull from… and Values pins and the source and tag pickers (phone and desktop); record them with `tests\record-screens.ps1 -Only workshop/pulls` once the pins exist. Add a layout check in `tests/workshop-ui.test.js`: at 360 × 640 no horizontal scroll, and every new control at least 44 × 44, on that card and in the source picker (FR-017).
  - *Done note*: scenarios `workshop/<size>/pulls` (game card with a pull, source menu, item card with tags and values, tag picker, + Insert). The layout check is in `tests/pulls.test.js`; the pin's own ✕ (28 × 29) is shared by every pin and belongs to the phone-width gap known before this feature. The Workshop baselines were re-recorded after checking each difference: suggestions and the quest log list the two new quests, More tools lists the two new tools, and a sample page's own field now shows as a Values row.
- [X] T038 [P] GUIDE.md: §2 table gets `/drawfrom(tag=foe)` (whole game); the Workshop mode section describes Tags, Pull from…, Values, + Insert and the two quests.
- [X] T039 Run quickstart.md §1–§3; record in this file what was checked by hand.

  - *Done note*: §1 runs headless (278 passed; the 5 failures are the phone-width checks known before). §2 and §3 are for the author to try by hand.
---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (engine and stored names) → US1 → US2 → US4 → US3 → US5 → Polish.
- US3 needs US2 (stored names) and US4 (value blank and term kind). US5 needs US1–US4 (its checks read their
  facts). Within a phase, [P] tasks touch different files.

## Implementation Strategy

MVP: Phases 1–4 (tags and pulls written and read back). Then values, uses, quests, polish, each with its gate.
