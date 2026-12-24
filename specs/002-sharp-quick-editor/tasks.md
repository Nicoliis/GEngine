---
description: "Task list for Sharp & Quick Editor"
---

# Tasks: Sharp & Quick Editor

**Input**: Design documents from `/specs/002-sharp-quick-editor/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: INCLUDED. Constitution Principle IV requires tests in the same change. Within each story, write the test tasks first and see them fail.

**Organization**: tasks are grouped by user story, so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: the user story the task belongs to (US1–US5)

## Ground rules for every task

- **No build step, no dependencies.** Plain browser JavaScript, in the existing style: each module in its own scope, the `Editor` namespace, and a purpose comment at the top of every file.
- **The engine and the player are not changed** (`engine/`, `elements/`, `index.html`).
- **Reuse what exists**: `Editor.readDocument` and `Editor.writeDocument`, `Editor.words`, `Editor.refs`, `Editor.seek`, `Editor.schema`, `Engine.schema`, `Engine.parseExpression`, `Engine.walk`, and `Editor.Controls`.
- **Fixtures are only `game-example/` and `tests/broken/`.** Never read, write or reference `Games/`.
- **Touch targets** are at least 44 × 44 CSS px. There is no sideways scroll at 360 px, and nothing works by hover alone (constitution v1.1.0).
- **Run the tests after every task**: `http://127.0.0.1:8000/tests/`, or `powershell -File tests\headless.ps1`.

---

## Phase 1: Setup

**Purpose**: test helpers and the file skeleton everything else uses.

- [X] T001 Create the folder `editor/flows/`. Add `<script>` tags to `editor/index.html` and `tests/index.html`, after `controls.js` and `views.js` (new files read `Editor.Controls` and `Editor.views` when they load) and before `views/text.js`, in this order: `history.js`, `drafts.js`, `lines.js`, `summary.js`, `flow.js`, `flows/item.js`, `flows/stat.js`, `flows/location.js`, `flows/scene.js`, `flows/lore.js`, `flows/page.js`, `flows/list.js`, `flows/game.js`, `flows/action.js`. Also add `views/card.js` after `views/map.js`. Each missing file gets a one-line placeholder with its purpose comment, so the pages load without errors.
- [X] T002 [P] Move `editorPage()`, `openDoc()` and `tabNames()` out of `tests/views.test.js` into a new `tests/frame.js`, loaded before the suites in `tests/index.html`. Give `editorPage({ width = 1400, height = 900 } = {})` a size, and add `clicks(page)`, which counts every click in the frame, for the tap-count checks of SC-001, SC-002 and SC-004. Update `tests/views.test.js` to use them. All 82 existing tests must still pass.

**Checkpoint**: the test page loads every new script with no errors, and 82 tests pass.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the line converter, undo history, drafts, summary, flow runner and phone layout. Every story needs these.

**⚠️ CRITICAL**: no user story work begins until this phase is complete.

### Tests first

- [X] T003 [P] Write `tests/lines.test.js` against [contracts/lines.md](contracts/lines.md):
  - for every plain effect value in `game-example` (found with `Engine.walk`), `Editor.lines.toEffects(Editor.lines.fromEffects(v), v) === v`, the same object;
  - for every condition in `game-example`, `fromCondition` gives lines or `null`, and `toCondition(fromCondition(t)) === t` whenever it is not null;
  - the exact mappings of research R4: `stats: { food: 5, nerve: -2 }` gives lines `add Food 5` and `take away Nerve 2`; `gain: bread` gives `give Bread 1`; `gain: { bread: 2 }` gives `give Bread 2`; `stats: { food: "-1d4" }` gives `take away Food 1d4`; `flag(met-peddler) and coin >= 2` gives `needs flag met-peddler` and `needs Coin at least 2`;
  - `if`/`then`/`else` and `go: /drawfrom(events)` give `locked` lines and are written back unchanged;
  - `not flag(x) or coin > 1` gives `null`.
- [X] T004 [P] Write `tests/history.test.js` against [contracts/history-drafts.md](contracts/history-drafts.md). In the editor frame (`tests/frame.js`):
  - edit Bread's food amount, create a document, rename one and delete one;
  - Undo four times: every document is byte-identical to its file, and Save reports "Nothing to save." (SC-009);
  - Redo four times restores the four changes;
  - a new change after an undo empties Redo;
  - typing 5 characters into one field within 600 ms is one change;
  - Ctrl+Z inside a textarea does not trigger the editor's Undo.
- [X] T005 [P] Write `tests/layout.test.js` with `editorPage({ width: 360, height: 640 })`. With `game-example` open:
  - `document.documentElement.scrollWidth <= 360`;
  - every visible `button`, `select`, `input` and `[role=tab]` is at least 44 × 44, by `getBoundingClientRect`;
  - at width 1023, the list and the problems are hidden behind the "☰ Documents" and "⚠ Problems" buttons; at width 1024, all three columns are visible side by side.

### Implementation

- [X] T006 Implement the converter half of `editor/lines.js`: `Editor.lines.WORDS`, `fromEffects`, `toEffects`, `fromCondition`, `toCondition` and `describe`, exactly as in [contracts/lines.md](contracts/lines.md) and research R4.
  - **Line fields**, from data-model.md: `word` is one of "add, take away, set, give, take, teach, remember, forget, go, say, end (effects); needs (conditions)"; `parts` are exactly those the word needs; `locked` is true for what cannot be expressed; `source` is the position the line came from.
  - **Conditions** are read only with `Engine.parseExpression`.
  - **Names** are written with `Editor.seekers.nameToWrite`-style shortest names, and stat keys keep the spelling already in the file.
  - T003 must pass.
- [X] T007 Implement the line editor control in `editor/lines.js` as `Editor.lines.control(lines, onChange, ctx)`:
  - one row per line;
  - the word as a button that opens the choice of words (all 11 effect words, or `needs` for conditions);
  - then only that word's parts. Names are filtered as you type (Editor.refs entities), with the names used most recently in this session first (FR-002), and "Create the stat/item/place/lore *name*", which calls `ctx.queue({ type, name, context })` and uses the name at once, marked "(new)". Amounts have − and + buttons plus typing, accepting dice. Typing a negative amount on an `add` line turns it into `take away` with the positive amount, and the reverse (FR-008);
  - locked lines show `Editor.words` text and "Opens in Actions" (`Editor.reveal`);
  - every control has an `aria-label`.
- [X] T008 Implement `editor/history.js`: `Editor.history.record`, `touched`, `undo`, `redo`, `clear`, `canUndo` and `canRedo`, as in research R7.
  - Documents are stored as `structuredClone`s.
  - Edits are committed 600 ms after the last change to a document, by comparing `Editor.writeDocument` output.
  - A new change empties `undone`.
- [X] T009 Wire the history into `editor/app.js` and `editor/index.html`:
  - `changed()` calls `Editor.history.touched(state.current)`;
  - `add`/create, `rename` and `remove` call `Editor.history.record` with before and after maps (rename is one change across two paths);
  - **↶ Undo** and **↷ Redo** buttons in the header, disabled when empty;
  - Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z, ignored when `event.target` is an input, textarea or `[contenteditable]`;
  - after an undo or redo: restore into `state.docs`, run `check()`, `list()` and `draw()`, open the affected document, and show "Undone: <label>" in `#message`;
  - `Editor.history.clear()` in `load()`. T004 must pass, except the label wording, which T046 refines.
- [X] T010 [P] Implement `editor/drafts.js`: `Editor.drafts.list`, `save` and `remove`, stored in `localStorage["editor-drafts:" + Engine.norm(title)]` as in [contracts/history-drafts.md](contracts/history-drafts.md).
  - **Draft fields**: `id`, `type`, `step`, `meta`, `body`, `queue`, `created`.
  - Storage errors fall back to memory, with a one-time `#message` warning that unfinished elements will not survive a reload.
- [X] T011 Implement the registry and runner in `editor/flow.js`, as in [contracts/flows.md](contracts/flows.md):
  - `Editor.flows.register`, `get` and `typeOf`;
  - `Editor.flow.start`, `editStep`, `resume` and `leave`;
  - **the step screen**: progress mark, summary parts, question, body (scrolls on its own), and a sticky bottom bar with Back, Skip (optional steps only) and Next, or Done on the last step;
  - **no automatic moving on**; Enter is the same as Next. When every remaining step is optional, **Done** appears beside Next (FR-001a);
  - **long option lists** (more than 12): a filter box, with the most recently used options first (FR-002);
  - **checks**: Next is blocked while `step.check` returns text or a line has an empty part, with the reason shown;
  - **conditional steps**: steps whose `when` is false are skipped;
  - **the queue**: deduplicated by type and `norm(name)`, with the "Next: set up the stat Sanity · 1 more after this" banner;
  - **leaving**: `leave()` and opening another document turn the current flow and the queue into drafts;
  - every answer saves the draft.
- [X] T012 Add the shared steps to `editor/flow.js` as `Editor.flows.common`:
  - `type`: choose among Place, Scene, Item, Stat, Lore, Page and List;
  - `name`: the slug and file path, shown under the field with "change folder". The default folder is research R2: the folder holding most documents of that type, else `items`, `places`, `scenes`, `stats`, `lore`, `pages` or `lists`. A taken name shows "Already used — try *name-2*";
  - `prose`: the description or text, written to `doc.body`;
  - a `lines` step factory `(key, ask, { optional, condition })`, which reads and writes `meta[key]` through `Editor.lines`.
- [X] T013 Implement `editor/summary.js`: `Editor.summary(doc, path)` gives `{ title, parts, also }`, and `Editor.summary.sentence(doc, path)` the joined text, as in research R3.
  - Parts come from the flow steps' `part(doc)`.
  - `also` lists, through `Engine.walk`, every key no step owns, locked lines, and prose links, each with `trail` and `view` (`Editor.refs.viewOf`).
- [X] T014 The phone layout in `editor/editor.css`, `editor/index.html` and `editor/app.js` (research R8):
  - below 1024 px (`@media (max-width: 1023.98px)`), `#work` is one column;
  - "☰ Documents" and "⚠ Problems (n)" header buttons open `nav` and `aside` as `<dialog>` panels, closed by choosing a document or Escape;
  - from 1024 px, three columns with tighter gaps;
  - a global `min-height: 44px; min-width: 44px` for buttons, selects, inputs, tabs and option rows;
  - the step-screen layout: a flex column with the summary at the top, the body scrolling on its own, and a sticky bottom bar; the bar is kept above the on-screen keyboard with `visualViewport`.
  - Remove the old 62rem rule. T005 must pass.

**Checkpoint**: lines, history and layout suites pass, and all 001 suites still pass.

---

## Phase 3: User Story 1 - Build an item in a few taps (Priority: P1) 🎯 MVP

**Goal**: **+ New** → Item → name → description → Consumable → when used (lines) → Done. Includes creating a stat on the spot, the queued stat flow, and drafts.

**Independent Test**: at 360 × 640, create a consumable item that changes two stats, with no page scroll in any step and no typed name the game already knows. The file is correct, play test works, and the problems list stays empty (quickstart rows 1–3).

### Tests for User Story 1

- [X] T015 [P] [US1] Write `tests/flows.test.js`, part 1. Without the page, drive the item flow through its steps (each `write`) to create "Tonic": consumable, on-use `add` Food 5 and `take away` Nerve 2. Check:
  - `meta` equals `{ type: "item", kind: "consumable", "on-use": [{ stats: { food: 5, nerve: -2 } }] }`, with the description in the body;
  - `Engine.check` on `game-example` plus Tonic adds no problem;
  - a seeded run that gains and uses Tonic changes food by +5 and nerve by −2;
  - `Editor.summary.sentence` gives "Tonic — consumable. When used: +5 Food, −2 Nerve.".
- [X] T016 [P] [US1] Add to `tests/views.test.js` a test at 360 × 640 using `clicks(page)`: **+ New** → Item → … → Done for Tonic. Check:
  - at most 12 clicks, counting each Next (SC-001), with Nerve's line turned into `take away` by typing `-2` and Done used as soon as only optional steps remain;
  - no step screen has `scrollHeight > clientHeight` on the page (SC-003);
  - `items/tonic.md` is listed, with no new problems.
- [X] T017 [P] [US1] Add to `tests/views.test.js`:
  - **queue**: in the item flow, a stat part typed "Sanity" → "Create the stat Sanity". The line shows "Sanity (new)", and after Done the stat flow opens with the name "Sanity" and the start/max prefilled as 5 and 10;
  - **drafts**: leave a flow at step 3, reload the frame, and the "Unfinished" entry resumes at step 3 with the answers kept; discard asks for confirmation;
  - **choices**: a choice step does not move on until Next;
  - **drafts stay out**: with a draft open, Save reports nothing to save for it, it is not in a downloaded ZIP's file list, it adds nothing to the problems list or `Editor.refs`, and play test does not see it (FR-011);
  - **recent first**: after choosing Nerve in one line, the next stat part lists Nerve first.

### Implementation for User Story 1

- [X] T018 [US1] Write `editor/flows/item.js`:
  1. `common.type`;
  2. `common.name`;
  3. `common.prose` ("What does it look like?");
  4. `kind`: choose Tool or Consumable, default Tool, writing `kind`;
  5. `on-use`: `common.lines("on-use", "What happens when it is used?")`;
  6. `use-if`*: a condition lines step writing `use-if`;
  7. `passive`*: lines limited to add/take away, writing `passive` as `{ stat: n }`.

  Each step's `part` gives "consumable", "When used: …", "Usable if: …" or "While carried: …".
- [X] T019 [US1] Write `editor/flows/stat.js`:
  1. `common.type`;
  2. `common.name`;
  3. `common.prose` ("What does this number mean?");
  4. `limits`: a number-pair for start and max with − and + buttons and typing. Its `check` returns "The maximum is below the start" when max < start. It writes `step: 1` (when absent), `start` and `max`;
  5. `display`: bar, number or hidden;
  6. `on-empty`*: lines.

  The defaults when queued are start 5, max 10, bar.
- [X] T020 [US1] Replace document creation in `editor/app.js` and `editor/index.html`:
  - "+ New document", the folder "+" buttons and the welcome "New game" path call `Editor.flow.start` (a folder "+" passes `{ folder }`);
  - remove the `#new` dialog markup and the `create`/`add` functions it used, moving the slug and path checks into `common.name`;
  - finishing a flow adds the document to `state.docs`, records "Created the <type> <name>" in the history, runs `check()`, and opens the new document. Until the card exists (US3), it shows a finish screen with the whole summary sentence and buttons for the detailed tabs (FR-010); once T035 lands, it opens the card.
- [X] T021 [US1] Connect the queue in `editor/flow.js`: `ctx.queue` from `Editor.lines.control` and the pickers pushes onto the runner's queue. Defaults come from `context`, as in spec Assumptions: a stat gets 5/10/bar; an item named in a "when used" or "give" step is preselected as consumable; a place named from a place's connections is connected back to it. Queued flows start in order after Done.
- [X] T022 [US1] Show drafts in `editor/app.js`'s document list: an "Unfinished" group at the top, one entry per `Editor.drafts.list()` item ("Tonic (item, step 3 of 7)"). Tapping it calls `Editor.flow.resume`; ✕ discards after `confirm`. Drafts are never in `files()`, so they are never saved, zipped, checked, indexed or played.
- [X] T023 [US1] Run quickstart rows 1–3 at 360 × 640 in the device toolbar, and fix anything that differs.

**Checkpoint**: an item can be built in a few taps; stats can be created on the spot and set up next; unfinished work survives a reload.

---

## Phase 4: User Story 2 - The same quick flow for every type and for actions (Priority: P1)

**Goal**: flows for places, scenes, lore, pages, lists, the game itself, and actions.

**Independent Test**: at 360 × 640, create a place connected to the village, with an action that needs a flag, takes 1 coin and gives an item. The game loads with no problems, and the action works in play test (quickstart rows 4, 5 and 12).

### Tests for User Story 2

- [X] T024 [P] [US2] Add to `tests/flows.test.js`, driving each flow without the page:
  - **Mill** (a place connected to Village, with the action "Grind flour": `needs` flag met-peddler, `take away` Coin 1, `give` Bread 1) checks with no new problems, and a scripted run can take the action;
  - a **scene** offering the folder `origins` writes `choices: /all(origins)`, and one built with "one by one" Smith and Scribe writes `choices: [origins/smith, origins/scribe]`;
  - **lore** taught at the market adds a `learn` step to an action of `places/market`;
  - a **list** writes `- ` lines;
  - the **game** flow writes `title`, `start` and `on-turn`;
  - a **stat** with max < start is blocked by the check;
  - **plays as its summary says** (FR-022, SC-005), for each flow: a seeded run reaches the new scene and offers its choices; the new stat is in the run with its start value; the lore is learned on first entering the market; the list can be drawn from; the game starts at the chosen place.
- [X] T025 [P] [US2] Add to `tests/layout.test.js`: every step screen of every flow (item, stat, location, scene, lore, page, list, game, action), opened at 360 × 640, has no page scroll, and its summary, question and bottom bar are inside the viewport (FR-018, SC-003). Add to `tests/views.test.js`: SC-004. Count clicks to build Mill with its action via the flows versus via the 001 tabs (Header for the connection, Actions for the action), and assert flows ≤ 50% of the tabs count.

### Implementation for User Story 2

- [X] T026 [P] [US2] Write `editor/flows/action.js`:
  1. `label` (name kind);
  2. `if`*: condition lines;
  3. `do`: lines.

  It writes one entry of the parent's `actions` list. The step context gives the parent document and index; `part` gives "Label: needs … → …".
- [X] T027 [P] [US2] Write `editor/flows/location.js`:
  1. type, name, prose;
  2. `connections`: pick-many places from `Editor.refs.entities("place")`, filtered, with "Create the place *name*" (queued, connected back). Writes `adjacent`, as a list when there are several;
  3. `actions`*: a list of action summaries with "+ Add an action", which runs the action flow as a sub-flow and returns;
  4. `on-enter`*: lines.
- [X] T028 [P] [US2] Write `editor/flows/scene.js`:
  1. type, name, prose;
  2. `offers`: choose "documents to choose from" or "actions";
     - documents: the folder-or-pick step, folders first ("everything in origins", which writes `choices: /all(origins)`), then "pick them one by one" (writes the `choices` list, with "Create…" queued);
     - actions: as in location;
  3. `as`*: a name;
  4. `on-choose`*: lines.

  `part` gives "Offers a choice of everything in origins".
- [X] T029 [P] [US2] Write `editor/flows/lore.js`:
  1. type, name, prose;
  2. `taught-where`*: pick-many among places and actions. A place gets `{ learn: <lore> }` appended to its `on-first-enter`; an action gets it appended to its `do`. This is a change to another document, recorded as one history change across both paths.
- [X] T030 [P] [US2] Write `editor/flows/page.js` (type, name, prose, `on-choose`* lines) and `editor/flows/list.js` (type, name, `lines`: one input per line with "+ add a line"; Enter adds the next line; writes the body as `- ` bullets).
- [X] T031 [P] [US2] Write `editor/flows/game.js`:
  1. `title`;
  2. `start`: pick a place or scene, or create one (queued);
  3. `on-turn`*: lines.

  In `editor/app.js`, **New game** loads the two-file skeleton as today, then starts this flow on `game.md`.
- [X] T032 [US2] Run quickstart rows 4, 5 and 12, and fix anything that differs.

**Checkpoint**: every type and actions can be built from a flow.

---

## Phase 5: User Story 3 - Edit an existing document from its summary (Priority: P2)

**Goal**: every document opens on a card. Tapping a part edits just that step; what flows cannot express shows as "Also:" lines.

**Independent Test**: open `items/bread`, change "+3 Food" to "+4 Food" from its card in at most 3 taps; only that value changes in the file (quickstart rows 6–7).

### Tests for User Story 3

- [X] T033 [P] [US3] Write `tests/summary.test.js`. For every `game-example` document, `Editor.summary` gives parts and "also" lines. Check that:
  - `items/bread` has parts "consumable", "Usable if: Food is less than 10" and "When used: +3 Food";
  - `woods/clearing`'s nested branch in "Read the old marker" is an "also" line whose `view` is `actions`;
  - `origins/smith`'s own key `home` is an "also" line;
  - nothing is listed twice.
- [X] T034 [P] [US3] Update and add page tests in `tests/views.test.js`:
  - every document opens on the "Summary" tab, a list opens on "List", and an unreadable one on "Text". Update the 001 tests that expected Header to open first;
  - open `items/bread` → tap "+3 Food" → change it to 4 → Done, in at most 3 clicks (SC-002); the file differs only in that value;
  - opening and saving every `game-example` document through its card leaves it byte-identical (SC-007);
  - editing `places/village`, whose header has a `#` comment, from its card shows feature 001's comment warning once (spec edge case).

### Implementation for User Story 3

- [X] T035 [US3] Write `editor/views/card.js`, registering the view `{ id: "card", label: "Summary", order: -1 }`:
  - it applies when the document is readable and not a list;
  - it renders the title, the parts as chip buttons (`Editor.flow.editStep(path, part.step)`), the "Also:" lines as buttons (`Editor.reveal({ path, trail, view })`), and a row of buttons for the other tabs.
- [X] T036 [US3] Card-first opening in `editor/app.js`: open on `card`, a list on `list`, and `doc.error` on `text`. Remove `state.lastViewByType` and its use (FR-012 replaces 001's last-view memory). `Editor.reveal` with a `view` still opens that view.
- [X] T037 [US3] The single-step edit mode in `editor/flow.js` (`editStep`): one step screen with the step's answer prefilled from `read(doc)`, and Back = cancel and Done = write and return to the card. `write` changes the document only when the answer differs, so untouched documents stay byte-identical.
- [X] T038 [US3] Run quickstart rows 6–7, and fix anything that differs.

**Checkpoint**: day-to-day editing is a card and a tap.

---

## Phase 6: User Story 4 - A denser, calmer editor everywhere (Priority: P2)

**Goal**: the 001 detailed views get tighter, show no empty rows, and use segmented buttons for few-answer values.

**Independent Test**: at 360 × 640, the clearing's Actions and Header views have no sideways scroll and every control is at least 44 px; the first action's restrictions and first step are visible without scrolling. On desktop, three columns (quickstart rows 8–9).

### Tests for User Story 4

- [X] T039 [P] [US4] Add to `tests/layout.test.js`, at 360 × 640:
  - the Header and Actions views of `woods/clearing` pass the overflow and 44 px checks;
  - the first action card's "Only if" field and its first step are inside the viewport without scrolling;
  - in `stats/coin`'s Header, `display` is a row of `button[aria-pressed]` and not a `select`.

### Implementation for User Story 4

- [X] T040 [US4] In `editor/views/header.js`, render choice keys (`kind`, `display`, `results`, `type`) as segmented buttons with `aria-pressed`, marking the engine default as "(engine)". Remove the select for them.
- [X] T041 [US4] Tighten `editor/editor.css` for the Header, Actions, Map and seekers: smaller gaps and margins, labels beside their fields from 1024 px and above them below, action cards collapsed to their summary line until opened, and the seeker as a full-screen dialog below 1024 px. All controls stay at least 44 px.
- [X] T042 [US4] Run quickstart rows 8–9, and fix anything that differs.

**Checkpoint**: the detailed views match the quick feel.

---

## Phase 7: User Story 5 - One compact line per step, built from parts (Priority: P3)

**Goal**: the line editor's finer behaviour: Tab between parts, keeping shared parts when the word changes, and empty parts blocking Next.

**Independent Test**: in a "when used" step, build `add` `Food` `5` part by part. Only `add`'s fields appear, and the file holds `stats: { food: 5 }` (quickstart row 10).

### Tests for User Story 5

- [X] T043 [P] [US5] Add to `tests/lines.test.js` (page part, in the `#sandbox`):
  - choosing the word `give` shows exactly an item part and a quantity (1);
  - changing `add Food 5` to `set` keeps Food and makes 5 the value;
  - an empty part makes the step's Next show "Fill in every part" and stay;
  - Tab moves from the word to the next part.

### Implementation for User Story 5

- [X] T044 [US5] In `editor/lines.js` `control`: when the word changes, keep the parts the new word shares (stat, amount↔value, item, place…). Order the parts so Tab follows them. `Editor.lines.complete(lines)` returns false while a part is empty, and the runner's Next uses it (T011).
- [X] T045 [US5] Run quickstart row 10, and fix anything that differs.

**Checkpoint**: every effect and condition has the same small, predictable shape.

---

## Phase 8: Polish & cross-cutting concerns

- [X] T046 Undo labels in `editor/history.js`: the label is the document's display name plus the first `Editor.summary` part that differs between before and after ("Bread, +4 Food"); "Created/Deleted the <type> <name>"; "Renamed <old> → <new>". Finish T004's label assertions.
- [X] T047 [P] Update `GUIDE.md`'s editor section for:
  - "+ New" and its one-question steps;
  - cards and tapping a part;
  - lines (a word, then its parts);
  - things created on the spot being set up next;
  - Unfinished drafts;
  - Undo and Redo;
  - the phone layout (one column below 1024 px; Documents and Problems buttons).

  Do not mention `Games/`.
- [X] T048 [P] Performance check with no repository changes: build a temporary 200+ document copy of `game-example` in memory (as in 001's T070) and measure, with `performance.now()` on a real clock (not headless `--virtual-time-budget`): a step screen render, a card render, and one undo. Each must be under 100 ms, and the refresh after an edit must stay under 0.5 s.
- [X] T049 Accessibility pass over `editor/flow.js`, `editor/lines.js`, `editor/views/card.js` and the panels:
  - every control has an accessible name;
  - the step question is the screen's heading, and focus moves to it on each step;
  - Back, Skip and Next work by keyboard;
  - warnings never rely on colour alone;
  - nothing works by hover alone (FR-017): every `title` hint has a visible or tappable equivalent, and a test asserts that no step screen, card or panel needs `:hover` to show a control.

  Extend 001's "every field has an accessible name" test to the card and to every step screen.
- [X] T050 Clean-up: no dead code (the removed `#new` dialog and `lastViewByType` leave nothing behind), no `console.log`, and a purpose comment in every new file.
- [X] T051 Final check:
  - all suites green in the browser and in `tests\headless.ps1`;
  - quickstart §2 rows 1–12 pass at 360 × 640 and at desktop width;
  - `git status` shows changes only in `editor/`, `tests/`, `GUIDE.md` and `specs/`, and nothing under `Games/`.

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: depends on Setup, and blocks every story.
  - T006 → T007.
  - T008 → T009.
  - T011 → T012.
  - T013 needs T011's registry.
  - T014 is independent of T006–T013 (CSS and panels).
- **US1 (Phase 3)**: depends on Foundational. T018 and T019 come before T020 and T021.
- **US2 (Phase 4)**: depends on US1's T020 (creation goes through flows). The flow files T026–T031 are parallel; T027 and T028 use T026's action flow.
- **US3 (Phase 5)**: depends on Foundational (summary, runner). It needs the flows for the types whose cards it tests: items from US1, and places and scenes from US2.
- **US4 (Phase 6)**: depends on Foundational T014 only, and can run alongside US1–US3.
- **US5 (Phase 7)**: depends on T007.
- **Polish (Phase 8)**: after the stories you intend to ship.

### Story completion order

`Setup → Foundational → US1 (MVP) → US2 → US3`, with `US4` alongside any of them after Foundational, and `US5` after T007. Polish comes last.

---

## Parallel Examples

**Phase 2 tests**: `T003 lines.test.js`, `T004 history.test.js` and `T005 layout.test.js`.

**Phase 2 implementation**, in parallel streams:
- `T006 → T007` (lines)
- `T008 → T009` (history)
- `T010` (drafts)
- `T014` (layout)

**US2 flows**, all in separate files, after `T026` (action) for location and scene:

```text
T027 flows/location.js   T028 flows/scene.js   T029 flows/lore.js   T030 flows/page.js + list.js   T031 flows/game.js
```

**US4** can be done by a second person or session while US1–US3 proceed, since it is all CSS and `header.js`.

---

## Implementation Strategy

### MVP first (User Story 1)

1. Setup, then Foundational: lines, history, drafts, summary, the runner and the phone layout.
2. US1: the item flow with stats created on the spot and drafts.
3. **Stop and check**: quickstart rows 1–3 pass at 360 × 640, and all suites are green. The example from the request ("new element → item → description → consumable → +5 health, −2 sanity") works end to end.

### Incremental delivery

1. US2: every other type and actions.
2. US3: cards for day-to-day edits.
3. US4: denser detailed views (can overlap).
4. US5: the line editor's finer behaviour.
5. Polish: undo labels, the guide, performance and accessibility.

---

## Notes

- [P] means different files with no unfinished dependency. Two tasks touching the same file are never [P].
- Commit after each task or logical group. Commit only when asked, and never stage `Games/`.
- The 001 suites (roundtrip, check, refs, views) are the safety net: they must stay green throughout.

## Phase 9: Convergence

- [ ] T052 CRITICAL: split `screen()` in `editor/flow.js` (71 lines) and `render()` in `editor/views/header.js` (91 lines) into named helpers of one screen or less each, or record a justification for each in plan.md, per Constitution III (contradicts)
- [ ] T053 Reduce the taps to build a place with an action in `editor/flows/location.js`, `editor/flows/action.js` and `editor/flow.js` so the measured count in `tests/views.test.js` (now 15 against 17 for the tabs) is at most 50% of the tabs count, and tighten that test's assertion to the 50% target, per SC-004 (partial)
- [X] T054 Show expressible effect lists in `editor/views/actions.js` with `Editor.lines.control` (keeping 001's editors for branches and other effects lines cannot express), with a test in `tests/views.test.js`, per plan: views/actions.js "plain effects shown as lines where expressible" (partial) — **Closed, not done: superseded by spec 003** (spec 003 replaces the Actions tab's inline step editors with steps fields that open the steps screen (003 T029)).
- [ ] T055 Keep Redo reachable in one tap on screens narrower than 1024 px (not only inside the ⋯ menu) in `editor/index.html` and `editor/editor.css`, keeping the 360 px header free of sideways scroll, and extend `tests/layout.test.js`, per FR-019a (partial)
- [X] T056 In `editor/views/actions.js`, show "+ Only if" instead of an empty condition field for actions without one, per FR-015 (partial) — **Closed, not done: superseded by spec 003** (spec 003 replaces the inline "Only if" field with a one-line condition field (003 T022)).
- [ ] T057 In `editor/flow.js` `common.name`, check the name while typing and show "Already used — try …" at once, not only on Next, per spec edge case "A name already taken" (partial)
- [ ] T058 In `editor/flows/scene.js`, show folders as a filtered list when there are more than 12, per FR-002 (partial)
- [ ] T059 In `editor/flows/lore.js`, read where the lore is already taught (its `learn` uses from `Editor.refs`) into the "taught where" step when it is edited from the card, per US3 / FR-013 (partial)
- [ ] T060 Make the phone Documents, Problems and ⋯ panels keep focus inside while open (as `<dialog>` or with a focus trap) in `editor/index.html` and `editor/app.js`, per plan R8 (partial)
- [X] T061 Align the word part of a line with contracts/lines.md: keep the `<select>` and update `specs/002-sharp-quick-editor/contracts/lines.md`, or make it a button that opens the choice of words in `editor/lines.js`, per contracts/lines.md (contradicts) — **Closed, not done: superseded by spec 003** (spec 003 moves lines into the steps screen and rewrites the line editor (003 T028)).
- [ ] T062 Review the `Editor.test` and `Editor.app` hooks exposed by `editor/app.js`: justify them in a comment as test and flow seams, or remove them, per review of unrequested additions (unrequested)
