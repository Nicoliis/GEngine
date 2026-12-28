# Contract: weighted tables

**Files**: `engine/schema.js` (type `table`), `engine/library.js` (`bag` on a table), `engine/run.js`
(`tableEntries`, weighted `draw`, `all`), `engine/check.js`, `editor/lines.js` ("give from"),
`editor/workshop/tables.js` (new: chances for the card), `editor/workshop/pins/tables.js` (new: Rows pin),
Workshop card kind, source menu, result menu, tools, quests, facts; elements `rows-blank`, `table-blank`.

## Engine guarantees (tests in `tests/engine.test.js`, `tests/check.test.js`)

1. A draw naming a table picks by weight: over 1000 seeded draws of rows weighted 1, 10 and 5, each comes out within
   3 points of 1/16, 10/16, 5/16.
2. A tag row's weight is shared equally among the available elements carrying the tag; an unavailable one's share
   goes to the others.
3. A table row splits its weight by the inner table's chances; a nothing row gives `""`; leaves of one element add
   up.
4. "Never twice" never repeats an element in a run and reports "ran out" when only nothing is left or nothing at all;
   "all" gives every element with weight > 0 once, in table order.
5. `gain: /drawfrom(table)` draws each time the step runs.
6. The checker reports, on the table: a missing element or table, a tag nothing carries, a weight that is not a whole
   number ≥ 0, a total of 0, and a table reaching itself.
7. Every existing draw (folder, list, tags) gives the same results as before.

## Workshop guarantees (tests in `tests/tables.test.js`)

1. Rows pin round trip: every table it builds is read by the engine with no problems and opens again as the same
   rows; reading a table rewrites nothing.
2. Chances shown on the card equal the engine's leaf chances (rounded: "about N%", "under 1%").
3. A weight box takes a whole number ≥ 0; anything else is put back; one change is one undo entry.
4. Pull from… › a table writes `/drawfrom(<table>)` (or the how chosen); Give one from writes `gain: /drawfrom(<table>)`
   and reads it back as that result.
5. The quest `t-tables` is done when a table has two rows of different weights and a pull or a result draws from it.
