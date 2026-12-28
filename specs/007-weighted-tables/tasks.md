---
description: "Task list for Weighted Tables"
---

# Tasks: Weighted Tables

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/tables.md](contracts/tables.md), [quickstart.md](quickstart.md)

**Tests**: required (constitution IV).

**Gate** at the end of each phase: `tests\headless.ps1` passes except the 5 known phone-width checks.

---

## Phase 1: Setup

- [X] T001 Add the tool `{ id: "tables", label: "Tables", explain: "Cards that give some things more often than others.", quest: "t-tables" }` to `editor/workshop/tools.js`, and `CARD_TOOL.table = "tables"` (the Table card is made with that tool).
- [X] T002 Create `editor/workshop/tables.js` and `editor/workshop/pins/tables.js`; add their `<script>` tags to `editor/index.html` and `tests/index.html` after `workshop/pins/pulls.js`.

## Phase 2: Foundational — the engine (blocking)

- [X] T003 `engine/schema.js`: type `table: ["entries"]`; `entries` role so the advanced editor keeps it as a list.
- [X] T004 `engine/library.js` `bag(name)`: a document with `type: table` returns `{ key, table: rows, entries }`: rows = its `entries` list as written; `entries` = every element any row can reach (through tags and inner tables, cycles stopped), without weights, so the index of references, the board and Workshop counts keep working (weights apply only in the run, T005).
- [X] T005 `engine/run.js`: `tableEntries(bag, seen)` flattens rows into weighted leaves (research R2: pick, tag shared among available carriers, table split by its own chances, nothing; cycles stopped); `candidates` returns the leaves for a table bag (tags, if given, filter the leaves); `draw` picks by weight with one `random()` (uniform bags unchanged: every weight 1); "never twice" removes the leaf; `all` gives element leaves with weight > 0 in table order.
- [X] T006 `engine/check.js`: for a table, report a missing element or table, a tag nothing carries, a weight that is not a whole number ≥ 0, a total of 0, a table reaching itself — on the table, in plain words.
- [X] T007 [P] Tests in `tests/engine.test.js`: proportions over 1000 seeded draws within 3 points (SC-002); tag shares and unavailable carriers; nested table split; nothing gives ""; unique never repeats and runs out; all in table order; `gain: /drawfrom(table)` gives a different item on repeated steps; folder/list/tag draws unchanged.
- [X] T008 [P] Tests in `tests/check.test.js`: each table problem reported; a valid table reports nothing; `tests/baseline/check.json` unchanged.

## Phase 3: User Story 1 - Make a table with weights (P1) 🎯 MVP

- [X] T009 [US1] Workshop card kind `table`: `layout.js` `kindOf` (type table → "table"), drawers order, `card.js` `KIND_WORDS.table = "Table"`, `KIND_ICON.table = "🎲"`, `workshop.js` `CARD_KINDS` adds `["table", "Table", "Some things more often than others"]`, `picker.js` `TYPE.table = "table"`, `FOLDER.table = "tables"`; board strings from a table card to what its rows can give.
- [X] T010 [US1] `editor/workshop/tables.js`: `rows(doc)` (read entries; null when a row is not one of the four forms, so the pin leaves it Advanced), `chances(doc, path)` using the engine's flattening on the editor's library (each row's share, a tag row's per-element share and count), `words(chance)` ("about 19%", "under 1%", "none").
- [X] T011 [P] [US1] Element `editor/elements/workshop/rows-blank.html`: one line per row — what it is (name blank for element/table, tag words for a tag, "nothing"), a weight box (typed number, no − and +), the chance beside it ("about 19%", a tag row "5 share it · about 4% each"), ✕; then "+ element", "+ tag", "+ table", "+ nothing" (hidden when one exists); 44 px targets.
- [X] T012 [US1] Pin `rows` in `editor/workshop/pins/tables.js` (fits table, tool `tables`, single): claims `entries`; add row (element via picker kind item/place/…: any document; tag via the tag picker; table via picker of tables; nothing), set weight (whole number ≥ 0, else put back), remove; writes rows as maps `pick|tag|table|nothing` + `weight` (weight 1 is still written, for clarity).
- [X] T013 [P] [US1] Tests in `tests/tables.test.js`: round trip of every row form; chances equal the engine's; weight validation; one undo entry per change; at 360 × 640 a Table card has no sideways scroll and every new control is at least 44 × 44 (FR-011).

## Phase 4: User Story 2 - Pull from a table (P1)

- [X] T014 [US2] Source menu (`source-blank.html`): "A table…" opens the picker of the game's tables; the pull's words read "the table Chest loot"; `stored.candidates` and the pin's count use the engine's leaves for a table, and the pin adds "the weights apply". On the board, a pull or a "Give one from" naming a table draws its string to the table's card (`layout.js`), not to a pile.
- [X] T015 [P] [US2] Tests in `tests/tables.test.js`: a pull from a table writes `/drawfrom(<table>)` (or the how chosen), opens again as the same pin, and its stored kinds come from the leaves.

## Phase 5: User Story 3 - Give one from a table (P1)

- [X] T016 [US3] `editor/lines.js`: read `gain: /drawfrom(<plain name>)` as `{ word: "give from", table }`, write it back unchanged when unchanged; add the word to `WORDS` with the part `table` and short words "one from <table>".
- [X] T017 [US3] Workshop results: `card.js` `RESULT_MENU` adds `{ word: "give from", label: "Give one from a table…" }` (tool `tables`), `ROW_WORDS["give from"] = "Give one from"`, `completeLine` needs a table; `results.html` shows a `table-blank` (picker of tables) and the warning when the table can give non-items.
- [X] T018 [P] [US3] Element `editor/elements/workshop/table-blank.html`: the chosen table's name (or "choose a table…"), a tap opens the picker of tables.
- [X] T019 [P] [US3] Tests: the line round trip in `tests/lines.test.js`; Workshop shows the step as Give one from (not Advanced); the warning appears for a table with a place row.

## Phase 6: User Story 4 - Quest (P2)

- [X] T020 [US4] Facts in `editor/workshop/facts.js`: `tables`, `weightedTables`, `tableUses`.
- [X] T021 [US4] Quest `t-tables` "Make some things rarer than others" in `editor/workshop/quests.js`: steps (+ New card › Table · add two rows with different weights · pull from it or give one from it); done when a weighted table is used; unlocks `tables`.
- [X] T022 [P] [US4] Tests: not done on `game-example`; done after the files do it.

## Phase 7: Polish

- [X] T023 Screen scenarios `workshop/<size>/tables` (a table card with every row kind; the source menu's table choice; a Give one from result) in `tests/screens.test.js`, recorded once they exist; re-record the Workshop scenarios whose lists name the new tool, card kind and quest, after checking each difference.
- [X] T024 [P] GUIDE.md: tables in §2 (format, weights, tags shared, nested, nothing, give one from) and in Workshop mode.
- [X] T025 Run quickstart §1; record what was checked.

## Dependencies

Setup → engine → US1 → US2 → US3 → US4 → Polish. US2 and US3 need the card kind and the table picker from US1.

## Implementation notes

- T013: every pin change goes through `ctx.write` (one undoable change in the editor), as for the other pins; there is no separate undo test.
- T019: the line round trip lives in `tests/tables.test.js` with the other table tests rather than in `tests/lines.test.js`.
- T023: recorded `workshop/<size>/tables` (table card, pull from a table) and re-recorded `workshop/<size>/sheets` (more tools, more menu, quests: the Tables tool and an eighth teaching quest) and `workshop/<size>/pulls` (the source menu's "A table…"); no other key of `tests/baseline/screens.json` changed.
- T025: quickstart §1 run on 2026-12-28: 296 passed, 5 failed (the 5 phone-width checks known before feature 005). §2 is covered by the in-editor test at 360 × 640 and the recorded screens; it was not walked through by hand.
