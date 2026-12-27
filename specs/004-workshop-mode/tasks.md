---
description: "Task list for Workshop Mode"
---

# Tasks: Workshop Mode

**Input**: Design documents from `/specs/004-workshop-mode/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: included. Constitution Principle IV requires new editor views and behaviour to ship with tests in the same change. Fixtures are `game-example/` and `tests/broken/` only, never `Games/`.

**Organization**: by user story (spec US1–US7), each one testable on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US7)

## Path Conventions

This is a static browser app with no build step. New code goes in `editor/workshop/` (namespace `Editor.workshop`), tests in `tests/`. Every new script is added to **both** `editor/index.html` and `tests/index.html`, in dependency order, after `app.js`'s dependencies and before `app.js` unless stated.

Each module starts with a header comment saying its purpose (Principle I) and is wrapped in `(() => { … })()`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: folders, script tags and the shared file-name rule.

- [X] T001 Create `editor/workshop/` and `editor/workshop/pins/`, plus an empty `editor/workshop/workshop.css` linked from `editor/index.html` after `editor.css`
- [X] T002 Move the file-name rule `slugOf` from `editor/flow.js` (line 33) to `editor/schema.js` as `Editor.slugOf`. In `editor/flow.js`, use `Editor.slugOf`, and keep `Editor.flows.slugOf = Editor.slugOf` as an alias so `editor/flows/game.js` and `editor/flows/location.js` keep working
- [X] T003 [P] Add `<script>` tags for every planned `editor/workshop/*.js` and `editor/workshop/pins/*.js` file (plan "Source Code") to `editor/index.html` and `tests/index.html`. Order: `profile.js`, `tools.js`, `layout.js`, `facts.js`, `health.js`, `badges.js`, `quests.js`, `pins.js`, `pins/*.js`, `picker.js`, `card.js`, `coach.js`, `celebrate.js`, `board.js`, `workshop.js`, then `app.js`. Create each file with only its header comment and an empty IIFE, so the pages keep loading

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the mode switch, the app operations Workshop mode calls, the profile and the tool catalogue. Every story needs them.

**⚠️ CRITICAL**: no user story work begins until this phase is complete.

- [X] T004 Extend `Editor.app` in `editor/app.js` (see [contracts/shell.md](contracts/shell.md)):
  - expose `save`, `undo`, `redo`, `openFolder`, `openZip`;
  - add `play(path?)`, which generalises the existing `play(fromHere)` to start at `path`, keeping its own memory store;
  - add `newGame({ workshop })`, where `workshop: true` loads only `game.md` with text `---\ntitle: Untitled game\n---\n` and starts no flow;
  - add `onCheck(fn)`, which calls every registered `fn(index, library, problems)` at the end of `check()`.

  The existing button handlers must call these same functions.
- [X] T005 Add the `#workshop` root to `editor/index.html` as a sibling of `#work`, hidden by default. It contains `<header class="ws-top">`, `<div class="ws-note">`, `<div class="ws-viewport"><div class="board"></div></div>`, `<div class="ws-stack" hidden>` and an `aria-live="polite"` `<p id="ws-say">`. Also add a **Workshop** button (`id="to-workshop"`) to the advanced editor's header in `editor/index.html`, with matching styles in `editor/editor.css` (44 px, visible label)
- [X] T006 [P] Implement `Editor.workshop.profile` in `editor/workshop/profile.js` (research R11, data-model "Author profile"):
  - **Storage**: `localStorage["editor-profile"]` holding `{ v: 1, unlocked: [toolId], questsDone: [questId], skipped: [questId], badges: { badgeId: { game, date } }, mode: "workshop"|"advanced", view: "board"|"stack"|null }`.
  - **API**: `get()`, `update(fn)`, `startOver()`, `unlockAll(ids)` and `rank()`. The rank is *Apprentice* for 0–2 chapter quests done or skipped, *Journeyman* for 3–5, *Storyteller* for 6–8, and *Loremaster* for all 8 plus 5 suggestion quests done.
  - **Two tabs**: merge on the `storage` event.
  - **Storage refused**: fall back to memory, with one `Editor.app.say` warning.
  - **No game content**, ever.
- [X] T007 [P] Implement `Editor.workshop.tools` in `editor/workshop/tools.js` (data-model "Tool"):
  - **The list**, with `{ id, label, explain, quest, start }`. Start tools: `card:game`, `card:place`, `card:page`, `paths`, `write`, `play`. Chapter-unlocked tools: `card:item`, `give-take`, `actions` (q4); `card:stat`, `stat-change` (q5); `card:scene` (q6); `conditions` (q7); `endings` (q8). Teaching-quest tools: `card:lore` (`t-lore`), `secret` (`t-secret`), `flags` (`t-flags`). No other tools in this release (lists, draws, remembered values, unlocks, every-turn, sections and theme stay in the advanced editor).
  - **`offered(profile, quest)`**: `unlocked(profile)` plus the current or started quest's `unlocks` and `uses` (the tools a quest in progress lends; spec US4).
  - **`unlocked(profile)`**: returns a Set.
  - **`TIPS[kind]`**: the "How this works" text for game, place, scene, item, stat, lore, list, page, section. Two or three plain sentences and one example each (FR-010).
- [X] T008 [P] Write `tests/profile.test.js`:
  - the default profile;
  - `update` persists;
  - `startOver` clears;
  - `unlockAll` adds all tools;
  - `rank()` at boundaries 0, 2, 3, 5, 6, 8, and 8 + 5;
  - refused storage (stub `localStorage.setItem` to throw) keeps working in memory and warns once;
  - a simulated `storage` event merges.

  Register the suite in `tests/index.html`.
- [X] T009 Implement the shell in `editor/workshop/workshop.js` and `Editor.app.showMode(mode)` in `editor/app.js`:
  - **`showMode`** toggles `#work` and `#workshop`, keeps `state.current`, calls `Editor.history.flush()`, and stores `profile.mode`;
  - **`load()`** ends with `showMode(profile.get().mode ?? "workshop")` (FR-003);
  - **`Editor.reveal`** called while in Workshop mode switches to advanced first;
  - **the top bar** has Save · Undo · Redo · Play · ⋯, where ⋯ holds Advanced editor, Open folder, Open ZIP, New game (calls `newGame({ workshop: true })`), Profile, Board/Stack. From 1024 px, Advanced editor and Board/Stack sit outside ⋯. Every control has a text label or `aria-label`;
  - **`#to-workshop`** calls `showMode("workshop")`;
  - **`Editor.workshop.show`, `hide`, `refresh`, `flip` and `reveal`** exist as stubs, with `refresh` registered through `Editor.app.onCheck`.
- [X] T010 [P] Write the base phone-first styles in `editor/workshop/workshop.css` (research R15):
  - a cork background (CSS gradient, no images needed);
  - top bar and note strip below 1024 px, and the floating note top-left plus meter and drawer top-right from 1024 px;
  - every control at least 44 × 44 px;
  - `.ws-viewport` with `touch-action: none` and `overflow: hidden`, so the page never scrolls sideways;
  - a visible `:focus-visible` ring;
  - kind colours as CSS variables, each paired with a symbol and word in markup.

**Checkpoint**: an opened game shows an empty Workshop root by default. The switch works both ways, and undo still works after switching. The profile suite passes.

---

## Phase 3: User Story 1 - See my game as a corkboard (Priority: P1) 🎯 MVP part 1

**Goal**: every document is a card on a board laid out automatically, with strings, pan, pinch and zoom, Stack, problem marks, and a flip to the writing side.

**Independent Test**: spec US1. On `game-example/` at 360 × 640: every document is a card, the strings match its paths, pan and zoom work, and Stack shows the same cards.

### Tests for User Story 1

- [X] T011 [P] [US1] Write `tests/workshop-layout.test.js` on `game-example/`. Check that:
  - every document is placed exactly once;
  - two runs give identical positions;
  - adding one place moves only the cards after it in its own row or column;
  - the game card is row 0 and the start is row 1;
  - unreachable places land in the `unreached` band;
  - items, stats, lore and lists land in the `drawers` columns by kind;
  - the strings produced equal `Editor.refs` `index.links` (kinds `both`, `oneway`, `entrance`, `choices`, `start`, `joined`, `possible`).

  Register it in `tests/index.html`.

### Implementation for User Story 1

- [X] T012 [P] [US1] Implement the pure `Editor.workshop.layout(index, docs)` in `editor/workshop/layout.js` (research R3):
  - **The story band** is a breadth-first walk from the game card and start over `index.links`. Each row is ordered by its parents' average column, with ties broken by path;
  - **The `unreached` band** is one row ordered by path;
  - **The `drawers` band** has a column per kind ordered by path, with bag piles at the head of their members;
  - **Output**: `Map(path → { band, row, col })`;
  - **Card kinds** follow data-model "Card": game, place, scene, item, stat, lore, list, page, section.
- [X] T013 [US1] Implement the card face in `editor/workshop/board.js`. It is an `<article class="card kind-…">` with a `<button>` header showing:
  - a kind symbol plus the kind word (visually small, but in text);
  - the title, from `Editor.app.titleOfDoc`;
  - an excerpt (the first paragraph, about 80 characters);
  - marks `draft`, `new`, `problem` (count, as a button that calls `Editor.reveal` on the first problem) and `broken`.

  Drafts come from `Editor.drafts.list()`. Tapping a draft calls `showMode("advanced")` and `Editor.flow.resume(id)`.
- [X] T014 [US1] Render the board in `editor/workshop/board.js`:
  - cards absolutely positioned from `layout()`, using an 88 px tall grid unit;
  - one `aria-hidden` `<svg>` under the cards for strings, with a sagging line, an arrow marker for `oneway` and a dash for `possible` and draws to bag piles;
  - tapping a card highlights its own strings and their end cards, and dims the rest (FR-012).
- [X] T015 [US1] Add pan and zoom to `editor/workshop/board.js` with Pointer Events on `.ws-viewport` (research R4):
  - one pointer pans and two pointers pinch around their midpoint, applied as `transform: translate() scale()` on `.board` with no re-layout while moving;
  - the mouse wheel zooms;
  - arrow keys pan, `+` and `−` zoom, and `0` fits;
  - a **Fit** button;
  - taps on cards are disabled below the zoom where a card is under 44 px, where a tap zooms in instead.
- [X] T016 [US1] Add the Stack view to `editor/workshop/board.js`:
  - the same card components in a vertical list grouped by kind;
  - each card lists its strings as chip buttons ("Leads to Market") that flip the target card;
  - the Board/Stack toggle stores `profile.view`;
  - when `profile.view` is null, Stack is chosen if Fit would make cards smaller than 44 px.
- [X] T017 [US1] Wire the board into `editor/workshop/workshop.js`:
  - `show()` draws the board or Stack;
  - `refresh()` redraws only cards whose document text, marks or position changed, and redraws strings;
  - `reveal(path)` centres and highlights a card;
  - `flip(path)` opens an empty writing-side sheet (filled in US2): a full-screen sheet with **Back to the board** below 1024 px, and a 420 px side sheet from 1024 px. The flip animation is skipped under `prefers-reduced-motion`.
- [X] T018 [US1] Add `editor/workshop/workshop.css` styles for cards (index-card look, kind edge colour plus symbol), strings, highlight and dim, Stack, the sheets and the Fit button. Check 360 × 640 by hand against spec acceptance 1.1–1.8.

**Checkpoint**: US1 acceptance 1.1–1.5, 1.7 and 1.8 pass on `game-example/`. 1.6 waits for US2.

---

## Phase 4: User Story 2 - Write on a card (Priority: P1) 🎯 MVP part 2

**Goal**: name and text are written on the card, mechanics are added as pins, whatever pins cannot show is sealed as Advanced pins, and **+ New card** asks only the kind and name.

**Independent Test**: spec US2. Make Market, write its text, pin *Leads to* a new Road. Pin *Player can* [Buy bread] on the example market. Untouched files stay byte-identical.

### Tests for User Story 2

- [X] T019 [P] [US2] Write `tests/pins.test.js` ([contracts/pins.md](contracts/pins.md), guarantees 1–5):
  - **No loss**: for every `game-example/` document, `pins.of(doc)` followed by `Editor.writeDocument` with no edits gives the same text byte for byte.
  - **Coverage**: every header key except `name` and `type`, and every entry of `actions` and `on-*`, is claimed or Advanced.
  - **Locality**: each first pin's `set()` changes only its trail, and keeps the author's key spelling and order.
  - **Comments**: editing a pin on a document whose header has `#` comments asks once before the rewrite, as the advanced editor does (Principle V), and declining restores the header.
  - **Picker uses**: the picker's row for `bread` reports the places that give and use it, before it is chosen.
  - **Advanced**: a branch (`woods/clearing.md` "Read the old marker"), a draw and an xor condition each become Advanced pins and survive other edits unchanged.
  - **Simple conditions**: an `and` of carrying, compare, flag, knows and visited checks is simple, while `or`, `not (…)` and `min()` are not.

  Register it in `tests/index.html`.

### Implementation for User Story 2

- [X] T020 [US2] Implement the registry in `editor/workshop/pins.js` (research R5):
  - `register(def)`;
  - `of(doc, kind)`, which collects instances from every fitting pin, then makes Advanced pins for unclaimed header keys and unclaimed list entries in `actions` and `on-*`, plus values a pin returned as `advanced`;
  - `offer(kind, profile)`;
  - `isSimple(tree)`, using `Editor.condition.read` (data-model "Simple condition": one `and` group or a single check of carrying, compare stat vs number, flag, knows or visited, with no `not` on the group).

  An Advanced pin's sentence comes from `Editor.words` where it has one, and is otherwise "Something more".
- [X] T021 [P] [US2] Implement pins `title` and `starts-at` in `editor/workshop/pins/game.js` ([contracts/pins.md](contracts/pins.md) table), using `Editor.Controls.keyOf` for the author's spelling
- [X] T022 [P] [US2] Implement pins `leads-to` (`adjacent`, two-way) and `one-way` (`exits`) in `editor/workshop/pins/paths.js`. They read and write the name lists, and a `{{…}}` or command value is handed back as Advanced
- [X] T023 [P] [US2] Implement pins `player-can`, `on-enter` (with a *the first time only* toggle switching between `on-enter` and `on-first-enter`), `when-used` and `runs-out` in `editor/workshop/pins/actions.js`:
  - result lists are read and written only with `Editor.lines.fromEffects` and `toEffects`;
  - an entry with a branch, or anything the converter keeps raw, becomes Advanced;
  - `player-can` holds a label, an optional simple condition (`if`), and the results. `blocked`, `once` and `free` on an action are kept as written and shown as Advanced detail if present.
- [X] T024 [P] [US2] Implement pins `locked-until` (`access` plus `blocked`) and `secret-until` (`hidden: not (…)`, read back when the inner tree is simple) in `editor/workshop/pins/locks.js`, using `Editor.condition.read` and `write`
- [X] T025 [P] [US2] Implement pins `used-up` (`kind`: consumable or tool) and `usable-if` (`use-if`) in `editor/workshop/pins/items.js`
- [X] T026 [P] [US2] Implement pins `stat-range` (`start`, `min`, `max`, with `none` allowed for max) and `shown-as` (`display`) in `editor/workshop/pins/stats.js`
- [X] T027 [US2] Implement the blank picker in `editor/workshop/picker.js` (research R6):
  - a `<dialog>` bottom sheet listing `Editor.refs` entities of the wanted kind, recent first (a session list), with a filter box and **New…**;
  - each row shows how many places use the thing (the entity's `uses`), and an expand button lists those places in plain words before the author chooses (constitution Principle II: "show where each thing is used before a choice is confirmed"; FR-035);
  - **New…** asks the name in the same sheet, creates `<folder>/<Editor.slugOf(name)>.md` (folder per research R7: the kind's most used folder, otherwise `places/`, `scenes/`, `items/`, `stats/`, `lore/`, `lists/`, `pages/`; `-2`, `-3` when taken) with `type` set, and returns the name;
  - pin edit plus creation are one change through `Editor.app.together`;
  - number blanks are plain `inputmode="numeric"` inputs, and choice blanks are segmented buttons.
- [X] T028 [US2] Implement the writing side in `editor/workshop/card.js`:
  - the name `input` (writes `name`, or renames when the author asks through the card menu);
  - an auto-growing body `textarea` bound to `doc.body`, which calls `Editor.changed()` as the author types;
  - the pins as sentences with tappable blanks, opening `picker.js`;
  - **+ Pin**, which lists `pins.offer(kind, profile)` with label and one line, and never shows internal key names as the main label (FR-030);
  - Advanced pins as sealed tiles with **Open in the advanced editor**, which calls `Editor.reveal({ path, trail, view })`;
  - the **How this works** tip from `tools.TIPS`;
  - a card menu with Play from here (`Editor.app.play(path)`), Rename, Delete (same confirmation as today) and Open in the advanced editor (FR-011);
  - a `broken` card skips this and reveals the Text view (spec acceptance 2.6).
- [X] T029 [US2] Implement **+ New card** in `editor/workshop/workshop.js`. It is one sheet: pick a kind (only kinds in `tools.offered(profile, quest)`, plus More tools… once US4 lands), type a name, then **Done** calls `Editor.app.createDocument` with the R7 path, and the new card is flipped with the cursor in its text. The card carries the `new` mark until it has text or pins. No drafts are written
- [X] T030 [US2] Connect `flip(path)` in `editor/workshop/workshop.js` to `card.js`. The flipped card becomes the open document (`Editor.app.open` sets `state.current` without showing the advanced editor), so `keepComments` asks before a rewrite drops `#` comments (Principle V, research R13). Make each card change one undoable change (FR-036). Typing goes through `Editor.changed()`; pin edits and New… go through `Editor.app.together()`. The board, Stack and undo buttons update after each change
- [X] T031 [US2] Add the styles for the writing side, pins, blanks, picker, Advanced tiles and the tip to `editor/workshop/workshop.css`. Check spec acceptance 2.1–2.6 and 1.6 at 360 × 640 by hand

**Checkpoint**: US1 and US2 together let an author build and change a game entirely in Workshop mode, and `pins.test.js` passes.

---

## Phase 5: User Story 3 - Build my first game through quests (Priority: P1) 🎯 MVP part 3

**Goal**: the first chapter of 8 quests on a sticky note, with guidance, sample text and Skip. Each quest ticks itself off from the files, and Try it starts play at what was built.

**Independent Test**: spec US3. Finish all 8 in a new game on a phone, play to the ending, and the saved game has zero problems.

### Tests for User Story 3

- [X] T032 [P] [US3] Write `tests/facts.test.js`, part 1 (quests):
  - on `game-example/`, every chapter quest is done;
  - build a fresh game in the test with `Editor.app.newGame({ workshop: true })` and `Editor.test.create`, step by step through quests 1–8, and assert each quest turns done at its own step and not before. Quest 6 needs a scene with two actions that change different stats or items, go to different places, or end differently. Quest 7 needs `access` on a place whose checks name things obtainable in the game;
  - undoing the change that completed quest 4 shows it not done, while `profile.questsDone` keeps it.

  Register it in `tests/index.html`.

### Implementation for User Story 3

- [X] T033 [US3] Implement the pure `Editor.workshop.facts(index, library, problems)` in `editor/workshop/facts.js` (research R8). Fields:
  - `places`, `reachable`, `unreachable`, `deadEnds`, `start`, `titled` (title present, not `Untitled game`, prose not empty);
  - `endings`, and `reachableEndings`: an `end` in a reachable place or scene, in an `on-empty` of a changed stat, or in an `on-use` of a given item;
  - `statsChanged`, `statsNever`, `itemsGiven`, `itemsNever`, `loreTaught`, `loreNever`;
  - `scenesWithChoice`, `lockedPlaces`, `meetableLocks`, `secretPlaces`, `flagsSet`, `flagsChecked`, `branches`, `draws`, `unlocks`, `problems`.

  It reads only `Editor.refs` and the library. Drafts never appear.
- [X] T034 [US3] Define the chapter in `editor/workshop/quests.js` as data (data-model "Quest"):
  - ids `q1-first-page`, `q2-somewhere-to-stand`, `q3-a-road-out`, `q4-something-to-carry`, `q5-something-to-watch`, `q6-a-choice-that-matters`, `q7-a-locked-door`, `q8-the-end`;
  - each has `aim`, `teaches`, `explain`, `steps: [{ say, target, sample? }]` (`target` is a `data-coach` value), `done(facts)` as in spec US3's table, `unlocks` (tools from T007), `uses` (tools its steps need that it does not teach; for example, q4 `uses` `write`, q7 `uses` `give-take`), and `tryAt(facts)` (research R13);
  - define the three teaching quests `t-lore`, `t-secret` and `t-flags` the same way (research R10), with `chapter: null`. **Show me** in More tools… opens them;
  - sample text is written fresh, in a neutral lamplight theme, unrelated to `Games/`;
  - add `current(facts, profile)`: the first chapter quest not done and not in `profile.skipped`.
- [X] T035 [US3] Implement guidance in `editor/workshop/coach.js`:
  - show the current step's `say` in the note, with a **Use this** button for `sample` that fills the focused field;
  - outline the element with the matching `data-coach` attribute;
  - never move focus or block taps.

  Add `data-coach` attributes in `board.js`, `card.js` and `workshop.js`: `new-card`, `card:<kind>`, `pin:<id>`, `add-pin`, `play`, `name`, `text`.
- [X] T036 [US3] Implement the sticky note in `editor/workshop/workshop.js`:
  - it shows "Quest N of 8", the aim, **Start** (begins the steps), and **Skip, I know this** (adds the id to `profile.skipped` and unlocks its tools);
  - on refresh, a quest that just turned done is added to `profile.questsDone`, its tools are unlocked, and the note shows **Try it**, which calls `Editor.app.play(quest.tryAt(facts))` and says when it skipped ahead;
  - a quest that is no longer done shows again, with a plain reason;
  - after quest 8 (done or skipped), show the chapter summary.
- [X] T037 [US3] Style the sticky note, the steps and the coach outline in `editor/workshop/workshop.css` (a collapsible strip below 1024 px, floating from 1024 px). Check spec acceptance 3.1–3.7 by hand at 360 × 640

**Checkpoint**: the MVP is complete (US1 + US2 + US3). Run quickstart steps 1–9.

---

## Phase 6: User Story 4 - Few buttons at first, more as I learn (Priority: P2)

**Goal**: locked tools are hidden from **+ New card** and **+ Pin**. More tools… offers Show me and I know this, alongside the rank, Unlock everything and Start over.

**Independent Test**: spec US4. A fresh profile offers only the start tools. Quest 4 unlocks items. I know this on stats works. `game-example/` shows everything.

- [X] T038 [P] [US4] Add tests to `tests/profile.test.js`:
  - `pins.offer` and the New card kinds follow `tools.offered`;
  - a fresh profile offers only `card:game`, `card:place` and `card:page` kinds;
  - while quest 4 is current, items, giving and *Player can* are offered even though they are not unlocked yet, and they stay offered after it is done or skipped;
  - pins on `game-example/` cards are listed whatever is locked (FR-021).
- [X] T039 [US4] Filter **+ New card** kinds and **+ Pin** offers by `tools.offered(profile, quest)` (unlocked plus lent by the quest in progress) in `editor/workshop/workshop.js` and `editor/workshop/card.js`, and filter the results and condition checks offered inside blanks by tool ([contracts/pins.md](contracts/pins.md) "Results available" and "Condition checks available"). Existing pins are always shown, and a part using a locked or lent tool carries a "new to you" mark and its tip (spec acceptance 4.3)
- [X] T040 [US4] Implement **More tools…** in `editor/workshop/workshop.js`, as the last entry of + New card, + Pin and the blank result lists. It lists locked tools with label and one line, plus **Show me** (starts the teaching quest through `coach.js`) and **I know this** (`profile.update` to unlock, then redraw)
- [X] T041 [US4] Implement the Profile sheet in `editor/workshop/workshop.js`. It shows the rank name (`profile.rank()`), quests done, unlocked tools, **Unlock everything** and **Start over**. **Start over** asks "This resets your rank, tools and badges in this browser. Your games are not changed. Continue?", then calls `profile.startOver()`

**Checkpoint**: quickstart step 14, plus US4's independent test.

---

## Phase 7: User Story 5 - Know how playable my game is (Priority: P2)

**Goal**: the health meter as a percentage of the checks that apply, with a plain list in which each failed check leads to its card.

**Independent Test**: spec US5. `game-example/` reads 100%. A new place with no path drops it and names the place. Undo restores 100%.

- [X] T042 [P] [US5] Add health tests to `tests/facts.test.js`:
  - `game-example/` gives `percent` 100, with every check `pass` or `na`;
  - `tests/broken/places/island.md` fails "all places reachable" and names it, and `tests/broken/places/dead-end.md` fails "no dead ends";
  - a game with only `game.md` gives `percent: null`;
  - `na` checks do not count;
  - the percentage is `round(100 × pass / (pass + fail))`.
- [X] T043 [US5] Implement the pure `Editor.workshop.health(facts)` in `editor/workshop/health.js`. The checks are, in order: has a start · all places reachable · no dead ends · a reachable ending · stats changed · items obtainable · lore learnable · no problems. Each returns `{ status: "pass"|"fail"|"na", docs, say }`. `na` follows research R9. `percent` is `null` before the first place
- [X] T044 [US5] Implement the meter in `editor/workshop/workshop.js` and `editor/workshop/workshop.css`:
  - the percentage in text plus a bar (not colour alone), or "A first page. Add a place to stand in." when `percent` is null;
  - tapping opens the list of checks with their status words; `na` reads "not used yet";
  - tapping a failed check calls `Editor.workshop.reveal(docs[0])`;
  - it updates on every `refresh()`.

**Checkpoint**: quickstart step 11.

---

## Phase 8: User Story 6 - Earn badges for milestones (Priority: P3)

**Goal**: badges are worked out from files, stored once in the profile, celebrated quietly, and shown in the drawer.

**Independent Test**: spec US6. *First string* is stamped once and stays after the path is deleted. Reduced motion shows no movement.

- [X] T045 [P] [US6] Add badge tests to `tests/facts.test.js`:
  - each of the 10 predicates on small built games;
  - `newlyEarned` returns a badge once, then not again after it is stored in the profile;
  - a badge stays in the profile after the files stop meeting it.
- [X] T046 [US6] Implement `Editor.workshop.badges` in `editor/workshop/badges.js`:
  - `list`: `first-place`, `first-string`, `first-branch`, `locked-door`, `secret-place`, `three-endings`, `lore-keeper` (5 lore), `roll-of-dice` (a draw or dice), `never-forget` (an unlock), `clean-desk` (10 or more documents and 0 problems), each with `name`, `hint`, `earned(facts)`;
  - `newlyEarned(facts, profile)`.
- [X] T047 [US6] Implement `editor/workshop/celebrate.js` (research R14):
  - a stamp over the note (keyframes of about 600 ms), a praise line in `#ws-say` (`aria-live="polite"`), and the badge moving to the drawer button (about 400 ms);
  - nothing modal; it goes away after 4 s or on tap;
  - no sound;
  - no animation under `prefers-reduced-motion: reduce`.

  It is also used for quest stamps from T036.
- [X] T048 [US6] Implement the badge drawer in `editor/workshop/workshop.js` and `editor/workshop/workshop.css`. It lists every badge with a text name and hint: earned ones show their game and date, unearned ones show as outlines. On `refresh()`, write `newlyEarned` into `profile.badges` as `{ game: title, date: YYYY-MM-DD }` and celebrate them one by one

**Checkpoint**: quickstart step 13.

---

## Phase 9: User Story 7 - Get the next quest from what my game needs (Priority: P3)

**Goal**: after the chapter, up to 3 suggestions from health gaps, unused things and locked tools, with Not now.

**Independent Test**: spec US7. After the chapter, a stat that nothing changes is suggested. Following it ticks it off. Not now hides it until the game changes.

- [X] T049 [P] [US7] Add suggestion tests to `tests/facts.test.js`:
  - at most 3, health gaps first;
  - an unused stat produces `s-stat-never-<stat>`;
  - a hidden suggestion stays hidden while its facts fingerprint is unchanged and returns when it changes;
  - with no gaps and every tool unlocked, the list is empty.
- [X] T050 [US7] Implement `quests.suggest(facts, profile, hidden)` in `editor/workshop/quests.js` (research R10):
  - **Rules**: health gaps (unreachable place, dead end, no ending), then `statsNever`, `itemsNever`, `loreNever`, then locked tools, each with its teaching quest;
  - **Ids**: `s-<rule>-<subject>`;
  - **When done**: the id joins `profile.questsDone` and its tools unlock.
- [X] T051 [US7] Show suggestions in the note in `editor/workshop/workshop.js` once the chapter is done or skipped, each with **Start** and **Not now**. **Not now** keeps `{ id, fingerprint }` in memory (not in the profile). With none left, say so warmly and offer Play

**Checkpoint**: every story works on its own. Run the whole quickstart.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T052 [P] Write `tests/workshop-ui.test.js` with `editorPage()` from `tests/frame.js`:
  - **at 360 × 640**: no sideways scroll, and every visible control at least 44 × 44 (reuse `layoutChecks.small`) on the board, Stack, writing side, picker, More tools… and Profile;
  - **at 1280 × 800**: the flipped card is a side sheet and the board stays visible;
  - **mode switch**: an edit in Workshop mode shows in the advanced editor with undo available, and the reverse;
  - **SC-002**: with a fresh profile and a new game, count the controls visible without opening a menu, not counting the quest note and the board's Fit and zoom. Expect at most 6;
  - **SC-004**: in a generated 200-document game, make one pin edit and assert the card, health meter and quest note have updated within 1 s, and the advanced editor shows the change after switching.

  Register it in `tests/index.html`.
- [X] T053 [P] (Done in `tests/workshop-ui.test.js`, "flipping every card and saving rewrites nothing", because it needs the editor in a frame.) Add the editor round-trip check for Workshop mode to `tests/roundtrip.test.js`: open `game-example/`, flip every card with no edits, and the files are unchanged (SC-005)
- [X] T054 [P] Update `GUIDE.md`:
  - add a "Workshop mode" section before "The editor" (renamed "The advanced editor"), covering the board, Stack, writing on cards and pins, Advanced pins, quests and Try it, More tools… and the rank, health, badges, the profile and how to reset it, and switching modes;
  - keep the advanced editor text accurate (Constitution: documentation in the same change).
- [X] T055 Performance check: with a generated 200-document game in `tests/workshop-layout.test.js`, assert `layout()` plus `facts()` together take under 50 ms on the test machine, and log the time
- [X] T056 Run `powershell -File tests\headless.ps1`. All suites must pass, and every sample game must load with zero problems
- [ ] T057 (Open: needs a real touch phone. Done so far: automated 360 × 640 checks in `tests/workshop-ui.test.js`, and screenshots of the board, Stack, a card and a new game at 360 × 640 and 1280 × 800.) Walk through [quickstart.md](quickstart.md) steps 1–14 on a 360 px touch screen, then the desktop checks, and fix what fails (Constitution quality gate 4)
- [ ] T058 (Self-review done; SC-001 and SC-008 need people: see the follow-up note in plan.md.) Self-review against the plan's Constitution Check table, and record SC-001 (one writer new to the engine finishing the chapter: the time taken) and SC-008 (the owner's verdict) under a "Follow-up" note at the end of `specs/004-workshop-mode/plan.md`

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)** comes first.
- **Foundational (Phase 2)** depends on Setup and blocks every story.
- **US1 (Phase 3)** depends on Foundational.
- **US2 (Phase 4)** depends on US1, which provides the flip and card host.
- **US3 (Phase 5)** depends on US2: quests guide writing on cards, and the `data-coach` targets live in its UI.
- **US4 (Phase 6)** depends on US2 (the offers) and US3 (Show me starts quests).
- **US5 (Phase 7)** depends only on Foundational and US1 for `reveal`. `facts.js` comes from T033, which can be pulled forward if US5 is built before US3.
- **US6 (Phase 8)** depends on `facts.js` (T033) and the note (T036) for stamps.
- **US7 (Phase 9)** depends on US3, US4 and US5.
- **Polish** comes after the stories wanted.

### Within each story

The test task comes first and should fail. Then pure modules, then UI, then styles and the manual check.

### Parallel opportunities

- **Phase 1**: T003 alongside T002.
- **Phase 2**: T006, T007, T008 and T010 together. T004 and T005 alongside them (different files), with T009 after T004 and T005.
- **US1**: T011 and T012 together.
- **US2**: T019 first, then T021–T026, the six pin families in six files, all in parallel once T020 is in.
- **US3**: T032 alongside T033.
- **US5, US6, US7**: their test tasks (T042, T045, T049) in parallel. `health.js` and `badges.js` can be built in parallel.
- **Polish**: T052, T053 and T054 in parallel.

### Parallel example: User Story 2

```text
After T020 (registry):
  T021 pins/game.js · T022 pins/paths.js · T023 pins/actions.js
  T024 pins/locks.js · T025 pins/items.js · T026 pins/stats.js
Then T027 picker.js → T028 card.js → T029/T030 workshop.js → T031 CSS
```

## Implementation Strategy

### MVP first

1. Phases 1–2 (setup and foundation).
2. US1, the board: try it on `game-example/`.
3. US2, writing on cards: build and change a game without the advanced editor.
4. US3, quests: the tutorial chapter. **Stop and validate** with quickstart steps 1–9 on a phone. This is the first release candidate the spec calls the MVP, together with US4–US6 as listed in the spec's scope.

### Incremental delivery

Then US4 (locks), US5 (health), US6 (badges) and US7 (suggestions). Each is shippable and testable alone. Starter kits are out of scope (spec "Out of Scope").

## Notes

- **`Games/` is never used by tests or samples, and never committed.** Tests and samples use `game-example/` and fresh text.
- **The advanced editor's screens are not modified**, except the one **Workshop** button.
- **Workshop mode reuses models, never screens** (research R2). If a task seems to need `flow.js`, `summary.js`, the pop-ups or the seeker dialog, it is wrong.
- **Commit after each task or logical group.** Each story's checkpoint is a good place to stop.
