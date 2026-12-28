# Feature Specification: Weighted Tables

**Feature Branch**: `007-weighted-tables`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "We have the tags and we have the folders; those make the rewards inside be uniform. Can we create an element that is weighted on its pulls, like creating its own entity: inside it we could add entities individually or entire tags with weights, and when pulling the weights apply."

## Context

Feature 006 made pulling part of Workshop mode: a pull draws from a folder, a list, or every element with some
tags. Every one of those is **uniform**: each candidate has the same chance. A game cannot say "a gold ring
is rare, copper coins are common, and sometimes there is nothing", which is what loot, encounters and events
usually need.

This feature adds a **table**: a card of its own whose rows say what can come out and how likely each is.
A row is one element ("gold ring, weight 1") or a whole tag ("common-loot, weight 10"). A table is pulled from
like a folder or a tag: `/drawfrom(loot)` in the advanced editor, **Pull from… › a table** in Workshop mode.
When it is pulled from, the weights apply.

Decided with the author before this spec was written:

- A row that is a whole tag shares its weight among the elements carrying that tag: "common-loot, weight 10"
  with five common items gives each of them 2. Tagging a sixth item spreads the same chance thinner; it does not
  make common loot more likely overall.
- The feature follows the full Spec Kit flow.

Constitution v1.4.1 applies: files are the source of truth, phone first and plain words, one implementation per
concept (the engine's draw, read by the checker and the editor alike), tests in the same change, visual elements
as `.html` files.

## Clarifications

### Session 2026-12-28

- Q: Besides single elements and whole tags, what can a table row be? → A: Also a built-in **nothing** row (a
  pull that lands on it gives nothing) and **another table** (drawn by its own weights when the row is chosen).
- Q: Can a table be used directly in a list of results, or only through Pull from…? → A: Both: Pull from… (drawn
  when the run is built), and a result **Give one from [table]** that draws each time the result happens and gives
  that item (items only).
- Q: How is a row's weight entered on the card? → A: A whole number typed in a box, with no − and + buttons; the
  chance is shown beside it ("weighs 3 · about 19%").

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Make a table with weights (Priority: P1)

The author makes a **+ New card › Table** called "Chest loot". On it they add rows: **+ element** "Gold ring",
weight 1; **+ tag** "common-loot", weight 10; **+ element** "Nothing", weight 5. Each row shows its chance next to
its weight ("Gold ring, weight 1 · about 6%"), and a tag row also shows how many elements share it and each one's
chance. Changing a weight updates every chance at once.

**Why this priority**: the table is the feature; without it there is nothing to pull from.

**Independent Test**: make the table above, open its file in the advanced editor and see its rows with their
weights; change a weight and see the chances change on the card.

**Acceptance Scenarios**:

1. **Given** the tables tool unlocked, **When** the author makes a Table card and adds an element row and a tag
   row with weights, **Then** the file holds the table's rows in the form the engine reads, and the card shows
   each row with its weight and its chance in plain words.
2. **Given** a tag row, **When** the card shows it, **Then** it says how many elements carry the tag and the
   chance of each one ("5 share it · about 2% each").
3. **Given** a weight of 0 or a row whose element or tag no longer exists, **Then** the row says so in plain words
   and counts for nothing.
4. **Given** a row, **When** the author removes it with ✕, **Then** only that row leaves the file.

---

### User Story 2 - Pull from a table (Priority: P1)

On a chest, the author pins **Pull from…** and chooses **a table › Chest loot**, *one*, store into "found". In
play, the gold ring comes out rarely, common items often, and sometimes nothing. In the advanced editor a draw
from the table is written `/drawfrom(chest-loot)`, as for any pile.

**Why this priority**: a table is only useful when the weights apply where things are pulled.

**Independent Test**: pull many times (seeded runs) from a table with rows weighted 1, 10 and 5, and see each row
come out in roughly that proportion.

**Acceptance Scenarios**:

1. **Given** a table, **When** a draw names it (`/drawfrom(table)`, `/drawuniquefrom(table, 2)`, `/all(table)`),
   **Then** the engine draws by weight; "never twice" removes what was drawn and the rest keep their weights;
   "all" gives every element with a weight above 0.
2. **Given** a table, **When** the author builds a Pull from… pin, **Then** "a table" is offered as a source with
   the game's tables, and the pin says how many elements it can pull and that the weights apply.
3. **Given** 1000 seeded draws from a table weighted 1, 10 and 5, **Then** each row comes out within a few points
   of 1/16, 10/16 and 5/16.
4. **Given** a table that names a missing element or tag, or whose weights add up to 0, **Then** the checker says
   so in plain words before play.

---

### User Story 3 - Give something from a table each time (Priority: P1)

On a chest, the author adds to "Open it" the result **Give one from [Chest loot]**. Each time the player opens
the chest, the table is drawn again and the item that comes out is given; when the draw lands on nothing, nothing
is given.

**Why this priority**: loot that changes every time is the most common use of a weighted table; a pull stored when
the run is built gives the same thing every time.

**Independent Test**: add Give one from a table to an action, play it several times in one run, and see different
items given in the table's proportions.

**Acceptance Scenarios**:

1. **Given** a table, **When** the author adds the result Give one from [table], **Then** the file holds a give
   step whose item is a draw from that table (`gain: /drawfrom(chest-loot)`), and the card reads *Give one from
   Chest loot*.
2. **Given** that result, **When** it happens several times in one run, **Then** each time draws anew by weight
   and gives what came out; nothing gives nothing.
3. **Given** a table that can give things that are not items (places, pages), **Then** the result is still
   allowed, gives only items, and the card warns "This table can also give things that are not items: those give
   nothing."
4. **Given** the advanced editor, **Then** the step reads as a give of a draw, and what the advanced editor
   writes in that form shows as this result.

---

### User Story 4 - Learn tables through a quest (Priority: P2)

A teaching quest, **"Make some things rarer than others"**, has the author make a table with at least two rows of
different weights and pull from it into a name. It unlocks the **Tables** tool.

**Why this priority**: in Workshop mode every tool is learned through a quest.

**Independent Test**: start the quest in a game with a few items, follow its steps, press Done ✔.

**Acceptance Scenarios**:

1. **Given** the quest not done, **When** the files hold a table with two rows of different weights and a pull from
   it, **Then** Done ✔ completes it and unlocks Tables.
2. **Given** the quest in progress, **Then** its tools are lent and each step outlines what to tap.

---

### Edge Cases

- **The same element twice**: as its own row and through a tag row: its chances add up, and the card says so on
  both rows.
- **A tag row with no elements carrying it**: its weight counts for nothing; the row and the checker say "nothing
  is tagged … yet".
- **"Never twice" when everything was drawn**: the same "ran out" problem as any pile.
- **Elements not available yet** (`available:`): they do not come out, and their share of a tag row goes to the
  others carrying the tag.
- **A table row naming another table**: when that row is chosen, the inner table is drawn by its own weights.
  A table that reaches itself, directly or through others, is refused by the checker ("Chest loot names itself
  through Rare loot") and counts for nothing until fixed.
- **Nothing**: a pull that lands on the nothing row gives nothing: the stored name is empty, text shows nothing,
  and a "go to" or "give" with it does nothing. With "never twice", nothing may come out again.
- **"All" from a table**: every element any row can give (inner tables included), each once; nothing is left out.
- **Weights that are not whole numbers or are negative**: refused in Workshop mode; the checker reports them in
  a hand-written file.
- **Opening the file in the advanced editor**: the table's rows are an ordinary header list it shows and keeps;
  Workshop mode reads back what the advanced editor writes in the same form.

## Requirements *(mandatory)*

### Functional Requirements

**The table**

- **FR-001**: A document of a new kind, **table**, MUST hold rows; each row is one element, one tag, another
  table, or **nothing**, with a whole-number weight of 0 or more.
- **FR-002**: The engine MUST read a table as a pile: a draw naming it picks a row by weight; a tag row's weight is
  shared equally among the available elements carrying the tag; a table row is drawn by its own weights; a nothing
  row gives nothing; an element reached by several rows adds up its chances.
- **FR-003**: "Never twice" draws MUST remove what was drawn and keep the others' weights; "all" MUST give every
  element with a weight above 0, in table order.
- **FR-004**: The checker MUST report, in plain words, a row naming a missing element or table, a tag nothing
  carries, a weight that is not a whole number of 0 or more, a table whose weights add up to 0, and a table that
  reaches itself through its rows.

**In Workshop mode**

- **FR-005**: Workshop mode MUST offer a **Table** card kind (+ New card › Table) with a **Rows** pin: one row per
  entry, *[element, tag, table or nothing] weighs [n] · chance*, the weight a whole number typed in a box (no − and +
  buttons), **+ element**, **+ tag**, **+ table**,
  **+ nothing** (only one nothing row per table), ✕ to remove.
- **FR-006**: Each row MUST show its chance in plain words ("about 6%"), and a tag row how many elements share it
  and each one's chance; the chances MUST follow every change at once.
- **FR-007**: **Pull from…** MUST offer "a table" as a source, listing the game's tables, and say that the weights
  apply.
- **FR-007b**: A list of results MUST offer **Give one from [table]**: it draws from the table each time the result
  happens and gives the item that comes out (nothing when the draw lands on nothing, or on something that is not
  an item, with a warning on the card when the table can give such things).
- **FR-008**: The board MUST show a table as a card with strings to what it can give, and a pull from it as a string
  to the table.
- **FR-009**: A **Tables** tool and a teaching quest MUST be added; the quest is done when a table has two rows
  of different weights and something pulls from it.

**Everything else**

- **FR-010**: Every change MUST be one undo entry and rewrite only the table's rows (constitution V); the table
  MUST read the same in the advanced editor.
- **FR-011**: Every new control MUST work at 360 CSS px with 44 × 44 targets and be named for screen readers.
- **FR-012**: New visual elements MUST be `.html` elements; the screen baselines MUST cover the table card and
  the new source choice.
- **FR-013**: GUIDE.md MUST describe tables, in the file format section and in Workshop mode.

### Key Entities

- **Table**: a card (`type: table`) with an ordered list of rows.
- **Row**: one element, one tag, another table or nothing, and a whole-number weight.
- **Chance**: a row's weight over the table's total; for a tag row, divided among the elements carrying it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An author makes a table with three rows and pulls from it into a name in under 3 minutes on a phone.
- **SC-002**: Over 1000 seeded draws, every row of a test table comes out within 3 percentage points of its chance.
- **SC-003**: Every table the Rows pin builds is read by the engine with no problems and opens again as the same
  rows (round trip), and opening a table in Workshop mode rewrites nothing.
- **SC-004**: Every existing test still passes and every existing screen baseline still matches, apart from the
  lists that name the new tool, card kind and quest.

## Assumptions

- A row is written as a small map in the table's list: `- pick: gold-ring` / `weight: 1`, or `- tag: common-loot`
  / `weight: 10`. A row without a weight weighs 1.
- A table is drawn from by name, exactly like a folder or a list file; nothing else in the engine changes.
- What comes out of a table is an element (a document) or nothing, so it can be used anywhere a pulled element can
  (feature 006): its values, its name in text, "go to", "give". A row naming a table is written `- table: rare-loot`;
  the nothing row `- nothing: true`.
- The weights are whole numbers; chances are shown rounded to whole percentages ("about 6%", "under 1%").

## Dependencies

- Feature 006: Pull from…, stored names, the source choice, the picker's own choices.
- The engine's draws (`engine/run.js`) and checker.

## Out of Scope

- Weights that change during play (a weight written as a calculation).
- Rows of plain words (lines); a list file stays the way to pull a word.
