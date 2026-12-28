# Research: Weighted Tables

Phase 0 of [plan.md](plan.md), following the clarifications of [spec.md](spec.md).

## What is there today

- `engine/run.js` `draw` picks `left[Math.floor(random * left.length)]` (uniform); `candidates(bag, tags)` filters
  a bag's entries by tags and availability; `all` returns every candidate. A bag comes from `library.bag(name)`:
  a folder (documents), a file (its lines), or (feature 006) the whole game by tag.
- Effects resolve commands when they happen (`run.effect` calls `resolve(value)`), so `gain: /drawfrom(loot)`
  draws each time the step runs; an empty result gives nothing (`eachDoc` of `""`).
- `editor/lines.js` reads `gain: name` as a give line; a command value is not a name, so `gain: /drawfrom(x)` is a
  locked line today (Advanced in Workshop mode).
- Workshop mode (feature 006): Pull from… with a source blank and the generic picker; stored names; quests, tools,
  facts; the board places cards by kind (`editor/workshop/layout.js`).

## R1. A table is a document kind, read as a pile

- **Decision**: `type: table` with `entries:` a list of rows, each a map: `pick: <element>`, `tag: <tag>`,
  `table: <table>` or `nothing: true`, plus `weight: <whole number>` (absent = 1). `Engine.schema` gets the type
  `table: ["entries"]`. `library.bag(name)` on a table document returns `{ key, table: rows }` instead of a
  file's lines.
- **Rationale**: a draw names a table exactly like a folder or a list; nothing in commands changes.

## R2. How the engine draws from a table

- **Decision**: when a table bag is drawn from, `run.tableEntries(bag)` **flattens** it into weighted leaves
  (elements and nothing): an element row gives its weight; a tag row shares its weight equally among the available
  elements carrying the tag; a table row spreads its weight over that table's own leaves in proportion to their
  chances; nothing gives a leaf with no document. Leaves reaching the same element add up. `draw` then picks a leaf
  with probability weight / total (cumulative sum over one `random()`); "never twice" removes the drawn leaf and
  keeps the others' weights; `all` gives every element leaf with weight > 0, in table order, nothing left out.
  A cycle (a table reaching itself) is stopped while flattening (that row counts for nothing) and reported by the
  checker.
- **Rationale**: flattening gives exactly the chances of drawing the outer row then the inner table, uses the run's
  one random stream once per draw (seeded runs stay deterministic), and keeps "never twice" and "all" simple.
- **Alternatives considered**: drawing nested tables recursively at draw time (same chances, but "never twice"
  across nested tables becomes ambiguous); weights on folder entries (not asked).

## R3. Checker

- **Decision**: for each table: a `pick` or `table` that finds no document (or a `table` that is not a table), a
  `tag` nothing carries, a weight that is not a whole number ≥ 0, a total of 0, and a cycle, each reported in plain
  words on the table (`engine/check.js`, via the existing walk of documents).

## R4. Result "Give one from [table]"

- **Decision**: `editor/lines.js` reads `gain: /drawfrom(<plain name>)` (and writes it back) as a line
  `{ word: "give from", table: name }`; the word joins `WORDS` with the part `table`. Workshop's result menu gets
  "Give one from a table…" (tool `tables`), and the row reads *Give one from* [table]. A warning shows when the
  table can give something that is not an item. Anything else written with a draw stays locked as today.

## R5. Workshop: the Table card and the Rows pin

- **Decision**: card kind `table` (icon 🎲, word "Table"), made with + New card › Table (tool `tables`), placed in
  the drawers on the board, with strings to what its rows can give. Pin `rows` (fits table, single, always shown):
  one row per entry: what it is (element, tag, table, nothing) as a name blank or words, a weight box (number typed,
  no − and +), and the chance in plain words ("about 19%", "under 1%"); a tag row adds "5 share it · about 4%
  each". "+ element", "+ tag", "+ table", "+ nothing" (one nothing row per table), ✕. Chances are computed with the
  same flattening as the engine (`Editor.workshop.tables.chances(doc)`), from the files.
- **Pull from… › a table**: the source menu offers "A table…" (picker of the game's tables); `stored.read` accepts a
  table as a source (it already accepts any plain name); `candidates` uses the engine's flattening, so the count and
  kinds are right.

## R6. Tools, quest, facts

- **Decision**: tool `tables` ("Tables": "Cards that give some things more often than others."), quest `t-tables`
  "Make some things rarer than others" (make a Table, add two rows with different weights, pull or give from it),
  unlocking `tables`. Facts: `tables` (keys), `weightedTables` (a table with two rows of different weights),
  `tableUses` (tables drawn from by a pull or a result).

## R7. Elements (Principle VI)

- **Decision**: `rows-blank` (the rows with weights and chances) and `table-blank` (a table chosen for a result
  line); the source menu and the result menu gain entries.
