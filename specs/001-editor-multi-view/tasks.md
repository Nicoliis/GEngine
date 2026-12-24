---
description: "Task list for Editor Multi-View"
---

# Tasks: Editor Multi-View

**Input**: Design documents from `/specs/001-editor-multi-view/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: INCLUDED. Constitution Principle IV requires tests in the same change as new engine
behaviour and editor views. Within each story, write the test tasks first and see them fail.

**Organization**: tasks are grouped by user story, so each story can be built and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: the user story the task belongs to (US1–US5)

## Ground rules for every task

- **No build step, no dependencies.** Plain browser JavaScript, in the existing style: each
  module wrapped in its own scope, one global namespace per part (`Engine`, `UI`, `Editor`), and
  a purpose comment at the top of every file.
- **Never read, write, copy or reference anything under `Games/`.** The only fixtures are
  `game-example/` and `tests/broken/`.
- **The engine stays free of the page.** Files in `engine/` never touch `document` or `window`.
- **Reuse the engine.** Normalise names only with `Engine.norm`. Find documents only with
  `Library.find`. Read conditions only with `Engine.parseExpression`.
- **Run the tests after every task.** Use `http://127.0.0.1:8000/tests/` with `start.bat`
  running, or `tests\headless.ps1`.

---

## Phase 1: Setup (test harness and example game)

**Purpose**: a test page with no install, and the versioned example game every later task tests
against (research R9, R11).

- [X] T001 Create the folders `tests/`, `tests/broken/`, `tests/baseline/`, `tests/tools/` and `game-example/` at the repository root.
- [X] T002 [P] Write `tests/runner.js`, under 60 lines:
  - `group(name)`, `test(name, fn)` (supports `async`), `assert(value, message)`, and `equal(actual, expected, message)` (deep compare through `JSON.stringify`).
  - Run tests one after another. Render each group and each failure with expected and actual into `#results`.
  - Write `"N passed, M failed"` into `#summary`, and set `window.TEST_RESULT = { passed, failed, done: true }`.
- [X] T003 [P] Write `tests/fixtures.js`:
  - `Fixtures.folder(url)` walks the `python -m http.server` directory listing recursively (parse `<a href>`, skip `../` and dot-files). It returns `[{ path, text }]` for `.md`/`.txt` files, with text decoded from `arrayBuffer()` by `TextDecoder` so CRLF and BOM are kept byte-exact.
  - It throws if a URL contains `Games/`.
  - Add `Fixtures.game()` for `/game-example/` and `Fixtures.broken()` for `/tests/broken/`. Paths are relative to the folder.
- [X] T004 Write `tests/index.html`:
  - Elements `#summary` and `#results`.
  - Engine scripts in the same order as `index.html` (`../engine/core.js` … `../engine/check.js`).
  - Then `globalThis.Editor = {}; Engine.label = (name) => name;` as in `editor/index.html`, then `../editor/write.js`.
  - Then `runner.js`, `fixtures.js`, and a comment block marking where later suites and editor scripts are added.
  - A final script that awaits the fixtures and runs all suites.
- [X] T005 [P] Write `tests/headless.ps1`:
  - Locate `msedge.exe` under `${env:ProgramFiles(x86)}` or `$env:ProgramFiles`.
  - If nothing answers on `http://127.0.0.1:8000/`, start `python -m http.server 8000 --bind 127.0.0.1` from the repository root as a background process, and stop that process (only it) at the end.
  - Run `msedge --headless --disable-gpu --virtual-time-budget=120000 --user-data-dir=<temp folder> --dump-dom http://127.0.0.1:8000/tests/`.
  - Extract `#summary`, print it with each failure line, and `exit 0` only for `0 failed`.
- [x] T006 [P] Write `game-example/game.md`:
  - `title: The Lamplighter's Errand`, `start: scenes/arrival`, `on-turn: [ { if: turn() % 2 = 0, then: [ { stats: { food: -1 } } ] } ]` (food −1 every second decision, so the errand can be won; see T014).
  - `labels: { stats: Condition, inventory: Satchel }`.
  - `theme: { accent: "#c8902e", scheme: dark }`.
  - Prose: a 2–3 sentence title screen about being sent to relight the lamp beyond the old gate.
- [x] T007 [P] Write the opening scene and origins:
  - `game-example/scenes/arrival.md`: `type: scene`, `choices: /all(origins)`, `as: origin`, `on-choose: [ { go: places/village } ]`, and prose.
  - `game-example/origins/smith.md`: `name: The smith's child`, `home: places/village`, `on-choose: [ { gain: lantern }, { stats: { nerve: 1 } } ]`.
  - `game-example/origins/scribe.md`: `name: The scribe's apprentice`, `home: places/market`, `available: unlocked(lamplighter)`, `on-choose: [ { gain: { bread: 2 } }, { learn: the-gate } ]`.
  - Each origin gets one line of prose.
- [x] T008 [P] Write the stats:
  - `game-example/stats/food.md`: `type: stat`, `step: 1`, `start: 10`, `max: 10`, `index: 1` (starts full, so bread's `use-if: food < 10` starts blocked), and `on-empty: [ { end: { title: Too hungry to go on, text: "You sit down by the road and do not get up." } } ]`.
  - `game-example/stats/coin.md`: `type: stat`, `step: 1`, `start: 2`, `index: 2`, no `max`, no `display`.
  - `game-example/stats/nerve.md`: `type: stat`, `step: 1`, `start: 1`, `max: 5`, `display: hidden`.
  - Each has one or two sentences of prose describing what the number means. That prose is the stat-seeker's "info".
- [x] T009 [P] Write the places:
  - `game-example/places/village.md`: `type: location`, `adjacent: places/market, places/road`.
    - It contains one header comment line (`# the errand starts and ends here`), the fixture for research R10.
    - `on-first-enter: [ { let: { greeting: /drawfrom(greetings) } } ]`.
    - Prose uses `{{greeting}}` and links `[[the-gate]]`.
  - `game-example/places/market.md`: `type: location`, with three actions:
    - "Buy bread": `if: coin >= 1`, `blocked: You have no coin.`, `do: [ { stats: { coin: -1 } }, { gain: bread } ]`.
    - "Ask after the peddler": `if: flag(met-peddler)`, `do: [ { say: ... }, { learn: the-gate } ]`.
    - "Go home": `do: [ { go: "{{origin.home}}" } ]`.
  - `game-example/places/road.md`: `type: location`, `exits: places/gate`, with two actions:
    - "Travel on": `do: [ { go: /drawfrom(events) } ]`.
    - "Watch the sky": `once: true`, `do: [ { go: /drawuniquefrom(events, tag=weather) } ]`.
  - `game-example/places/gate.md`: `type: location`, `access: has(pass)`, `blocked: The warden wants to see a pass.`, `hidden: not knows(the-gate)`, `adjacent: woods`.
- [x] T010 [P] Write the woods section:
  - `game-example/woods/index.md`: `name: The Woods`, `entrance: ./clearing`.
  - `game-example/woods/clearing.md`: `type: location`, `adjacent: ./hollow`, with three actions:
    - "Read the old marker": `if: flag(lamp-lit)`. Its `do` holds one `if: nerve >= 2` step whose `then` contains a nested `if: has(bread)` with its own `then`/`else`, and whose `else` has a `say`. Both levels end in `learn: old-song`.
    - "Light the way home": `once: true`, `do: [ { connect: [places/village, woods/hollow] }, { say: ... } ]`.
    - "Finish the errand": `if: knows(old-song)`, `do: [ { unlock: lamplighter }, { end: { title: The lamp is lit, text: ... } } ]`.
  - `game-example/woods/hollow.md`: `type: location`, `on-enter: [ { unflag: lamp-lit }, { say: The wind takes your flame. } ]`. Prose contains `{{if flag(lamp-lit)}}…{{else}}…{{end}}`.
- [x] T011 [P] Write the events:
  - `game-example/events/storm.md`: `type: scene`, `tags: weather`, with action "Take shelter": `do: [ { stats: { food: -1 } }, { return: true } ]`.
  - `game-example/events/fox.md`: `type: scene`, with action "Chase it off": `do: [ { if: has(bread), then: [ { lose: bread }, { say: ... } ], else: [ { say: ... } ] }, { return: true } ]`.
  - `game-example/events/peddler.md`: `type: scene`, `tags: trade`, with two actions:
    - "Buy a pass": `if: coin >= 2`, `blocked: Two coins, the peddler says.`, `do: [ { stats: { coin: -2 } }, { gain: pass }, { flag: met-peddler }, { return: true } ]`.
    - "Walk on": `do: [ { return: true } ]`.
- [x] T012 [P] Write the items:
  - `game-example/items/bread.md`: `type: item`, `kind: consumable`, `use-if: food < 10`, `on-use: [ { stats: { food: 3 } } ]`.
  - `game-example/items/pass.md`: `type: item`, `kind: tool`.
  - `game-example/items/lantern.md`: `type: item`, `kind: tool`, `use-label: Light`, `passive: { nerve: 1 }`, `on-use: [ { flag: lamp-lit }, { say: The wick catches. } ]`. No `use-if`, so `lamp-lit` gains no extra check.
- [x] T013 [P] Write the lore and the list:
  - `game-example/lore/the-gate.md`: `type: lore`, with prose.
  - `game-example/lore/old-song.md`: `type: lore`, with a custom key `verse: |` holding 3 lines, and prose. Save this file with CRLF line endings: it is the CRLF fixture.
  - `game-example/lists/greetings.md`: no header, five `- ` bullet lines.
- [X] T014 Check `game-example/` with the engine.
  - Load it in `http://127.0.0.1:8000/` (choose the folder). Confirm no problems are listed, and that both endings can be reached by playing: go hungry, and finish the errand.
  - Fix the documents until true. Flag uses must stay exactly: `lamp-lit` set 1, cleared 1, checked 2; `met-peddler` set 1, cleared 0, checked 1.
- [X] T015 Write `tests/game-example.expect.json` by hand-counting `game-example/`:
  - document count (23);
  - for each entity kind (`flag`, `stat`, `item`, `lore`, `place`, `unlock`, `bag`), the list of names;
  - for `lamp-lit`, `met-peddler`, `food`, `coin`, `bread` and `lamplighter`, the count per use kind (data-model.md Reference "Uses by kind");
  - the set of reachable places (all of them);
  - the expected map links of `places/road` and `places/village`.

**Checkpoint**: the test page loads and reports `0 passed, 0 failed`. `game-example` plays from
start to both endings with no problems.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the shared walker and schema in the engine with checker parity, the reference
index, plain words, the editor schema and the generic seeker dialog. Every story needs these.

**⚠️ CRITICAL**: no user story work begins until this phase is complete. T016–T021 must be
finished before T024 changes `engine/check.js`.

- [X] T016 [P] Write the broken fixture game in `tests/broken/`. It contains `game.md` (`start: places/a`) and one document per case:
  - an unknown effect;
  - an unreadable condition;
  - a missing document name;
  - an unknown command;
  - a missing bag;
  - a flag checked but never set;
  - a flag set but never checked;
  - flags spelled `Leg-2a` and `leg2a`;
  - a stat without `step`;
  - two documents named `twin.md` in different folders, referred to by bare name;
  - a lore entry never taught or linked;
  - an item never given;
  - an unreachable place;
  - a place with no way onward;
  - a document whose header uses a tab;
  - a `go: "{{somewhere}}"` dynamic name.

  Give each document a comment line in its prose saying which case it is.
- [X] T017 Write `tests/tools/capture-baseline.html`. It loads the CURRENT engine scripts, runs `Engine.check` on a new `Engine.Library` built from `Fixtures.game()`, then from `Fixtures.broken()`, and shows `{ game: problems.list, broken: problems.list }` as pretty JSON in a `<pre>` with a "Download" button. Run it once and save the output as `tests/baseline/check.json`.
- [X] T018 [P] Write `tests/engine.test.js`:
  - **Parser**: maps, lists, `[a, b]`, `{a: 1}`, quoted text, `|` and `>` text, `# ` comments, `#aabbcc` kept, tabs rejected with line number, duplicate key rejected.
  - **Expressions**: precedence, `not`, `and`/`or`, name functions keep raw arguments, dice rejected when `pure`, `/` and `%` by zero give 0.
  - **Names**: `Engine.norm` ignores case, spaces, dashes and underscores.
- [X] T019 [P] Write `tests/games.test.js`:
  - `game-example` loads with 0 problems.
  - 200 seeded runs (`Engine.Run.create(library, { runs: 0, unlocks: {} }, "seed" + i)`, then `begin()`). Pick enabled options and usable items with a fixed LCG, as in the session harness, for up to 400 moves. Assert no exceptions, no dead end (no enabled option and no usable item while not ended), and no problem added during play.
- [X] T020 [P] Write `tests/roundtrip.test.js`. For every `game-example` document:
  - `Editor.writeDocument(Editor.readDocument(text)) === text`, byte-identical, including the CRLF file and the commented header (SC-003).
  - With `doc.original = {}` forcing a rewrite, re-reading gives deep-equal `meta` and the same `body`.
  - For the tab-indented `tests/broken/` document, `readDocument` sets `error` and keeps the text unchanged.
- [X] T021 [P] Write `tests/check.test.js`: `Engine.check` on `game-example` and `tests/broken/` produces exactly `tests/baseline/check.json`, with the same messages, `where` and order.
- [X] T022 Write `engine/schema.js` per [contracts/engine-walk.md](contracts/engine-walk.md):
  - `Engine.schema.keys(type)`, `role(type, key)`, `isEffects(key)`, `CONDITION_FUNCTIONS` and `EFFECT_TARGETS`.
  - Key roles for every key the engine reads (`engine/run.js`, `engine/check.js`, GUIDE.md §3–§5).
  - Defaults exactly as in research R7: stat `start` 0; stat `min` 0; stat `max` none; stat `display` "`bar` if it has a max, else `number`"; item `kind` `tool`; game `results` `popup`.
  - No DOM use.
- [X] T023 Write `engine/walk.js` per [contracts/engine-walk.md](contracts/engine-walk.md):
  - `Engine.walk(doc, visitor)` visits the header in key order, then the prose, calling `condition`, `effect`, `name`, `command`, `proseCode`, `proseLink` and `error`.
  - Each call carries `trail` (array path into `meta`, or `["body"]`) and `action` (`{ index, label }` or `null`).
  - `then`/`else` are walked as nested effect lists. An author mistake arrives as `visitor.error`, never as a thrown error.
  - Add `<script src>` tags for `schema.js` then `walk.js`, right after `expression.js`, in `index.html`, `editor/index.html` and `tests/index.html`.
- [X] T024 Rewrite `engine/check.js` as a visitor of `Engine.walk`. Keep every message string exactly as today. Iterate until `tests/check.test.js` passes with identical output.
- [X] T025 [P] Add to `tests/engine.test.js`:
  - Schema defaults equal what a built run of `game-example` does: `run.limit` and `run.stat` on `coin` and `food`, and the display rule from `elements/stats.html`.
  - Walker visits on `woods/clearing`: the trail of the inner `learn` in the two-level nested branch, and `action.label`.
  - `proseCode` and `proseLink` on `places/village` and `woods/hollow`.
  - `error` on the broken condition.
- [X] T026 Write `editor/schema.js`. Per type, the presentation of each key: `group` (`fixed` or `optional`), `label` and `hint`.
  - Fixed per type, from the spec's assumptions:
    - Location: `adjacent`, `exits`, `access`.
    - Scene: `choices`, `as`.
    - Item: `kind`, `use-label`.
    - Stat: `start`, `min`, `max`, `display`.
    - Lore: none.
    - Game: `title`, `start`.
  - Everything else the engine schema lists is optional.
  - Reuse today's labels from `editor/forms.js` `FIELDS` and `WORDS`.
  - Add a check in `tests/engine.test.js` that every key in `editor/schema.js` exists in `Engine.schema` for that type.
- [X] T027 Write `editor/refs.js`, implementing `Editor.refs` per [contracts/seekers.md](contracts/seekers.md) and [data-model.md](data-model.md) (Reference, Entity, Reference index, Map graph):
  - Build from `Engine.walk` over a fresh `Engine.Library(files)`.
  - Entities by kind with `display`, `doc`, `description` (prose first paragraph), `facts`, `uses` grouped by use kind, and `warnings`, per the data-model Warnings table.
  - Graph derivation rules exactly as in data-model.md: `adjacent` gives `both`, `exits` gives `oneway`, `entrance` gives `entrance`, `go` gives `goes`, `connect` gives `joined`, and bag commands give bag nodes.
  - `reachable` is a breadth-first search from `start` over every link, including bag members.
  - `deadEnd` marks a location with no outgoing link, where a location with `end:` is a valid terminus.
  - Dynamic names get `dynamic: true`.
  - `graph.around(id, expanded)` returns the centred neighbourhood, with neighbours beyond 12 grouped into a "+N more" node.
- [X] T028 Write `editor/words.js`: `Editor.words.condition(text)` and `Editor.words.effect(verb, value)` per research R4.
  - Phrase the parsed tree from `Engine.parseExpression`. Use display names from `Editor.refs` when available.
  - Fall back to the text as written for anything it cannot phrase.
  - Examples that must hold:
    - `nerve >= 2 and not flag(lamp-lit)` → "Nerve is at least 2 and *lamp-lit* is not remembered"
    - `stats: { food: -1d4 }` → "Take away 1d4 from Food"
    - `flag: lamp-lit` → "Remember: lamp-lit"
- [X] T029 [P] Write `tests/refs.test.js`:
  - Counts equal `tests/game-example.expect.json`. `lamp-lit` is set 1, cleared 1, checked 2; `met-peddler` is 1/0/1.
  - No flag in `game-example` carries a warning. In `tests/broken/`, the never-set flag and the never-checked flag are warned.
  - `Leg-2a` and `leg2a` merge into one entry.
  - The step-less stat is warned. `twin` appears twice with folders.
  - `{{somewhere}}` is `dynamic` and not reported as missing.
  - Every `game-example` place is reachable. The unreachable and dead-end broken places are marked.
  - Building the index for `game-example` takes under 50 ms.
- [X] T030 [P] Write `tests/words.test.js`: the three examples from T028, plus each comparison operator, `has(x, 3)`, `knows`, `visited`, `unlocked`, dice amounts, and the fallback for an unreadable condition.
- [X] T031 Write `editor/seekers.js`, the generic dialog per [contracts/seekers.md](contracts/seekers.md). `Editor.seek(kind, { current, pick = true })` returns a Promise of `{ name } | null`.
  - **Layout**: a native `<dialog id="seeker">` added to `editor/index.html`. A filter input and a `role="listbox"` list on the left, where arrow keys move the highlight. A detail pane on the right: description, facts, warnings, and uses grouped by kind, each use showing its document and action label.
  - **Behaviour**: highlighting never changes the caller's field. Enter or "Use this" confirms, and Escape cancels. Focus returns to the opener. `pick: false` hides the confirm button.
  - **Following a use** resolves `null` and calls `Editor.reveal(at)`.
  - **Dynamic names** are listed under "Decided during play" and cannot be confirmed.
  - Add seeker styles to `editor/editor.css`.
- [X] T032 Wire the index into `editor/app.js`:
  - `check()` also rebuilds `Editor.refs` from `files()` in the same debounced pass.
  - Add `Editor.reveal(at)`, which opens `at.path` and stores `state.focus = at` for the view to honour.
  - Add the `<script>` tags for `editor/schema.js`, `refs.js`, `words.js` and `seekers.js` to `editor/index.html`, and those that are testable to `tests/index.html`.

**Checkpoint**: all suites pass (engine, games, roundtrip, check, refs, words), and the checker
output is identical to the baseline. User stories can start.

---

## Phase 3: User Story 1 - Switch between focused views of one document (Priority: P1) 🎯 MVP

**Goal**: replace the single long form with tabs (Text, Header, Actions, and List for lists) over
the same document, by moving code out of `editor/forms.js` with no change in what each part does.

**Independent Test**: open documents of each type in `game-example`. Check which tabs are
offered, edit in one view, switch, and see the edit in the other view and in the saved file.
The roundtrip suite must stay green (quickstart §2 rows 1–3).

### Tests for User Story 1

- [X] T033 [P] [US1] Write `tests/views.test.js` (load the view scripts in `tests/index.html`):
  - For each `game-example` document, the views that apply equal the table in [contracts/views.md](contracts/views.md). Example: `places/village` → text, header, actions; `stats/food` → text, header, actions; `lists/greetings` → text, list.
  - A `doc.error` document offers only text.
  - Rendering every view of every document without edits leaves `Editor.writeDocument(doc)` byte-identical to the file.

### Implementation for User Story 1

- [X] T034 [US1] Create `editor/controls.js`. Move from `editor/forms.js` into `Editor.Controls`, unchanged: `h` (keep the `Editor.h` alias), `keyOf`, `put`, `number`, `show`, `row`, `button`, `input`, `area`, `select`, `raw`, `names`.
- [X] T035 [US1] Create `editor/views.js`, implementing `Editor.views.register(view)`, `Editor.views.all()` and `Editor.views.applicable(doc, ctx)`, sorted by `order`, per [contracts/views.md](contracts/views.md).
- [X] T036 [P] [US1] Create `editor/views/text.js`, the `text` view (order 0). Move the source-text branch of `draw()` from `editor/app.js`, keeping its behaviour: the text is kept exactly as typed while unreadable, and the reason is shown above.
- [X] T037 [P] [US1] Create `editor/views/list.js`, the `list` view (order 1). Move `Editor.asList` and `listEditor` from `editor/forms.js`, with the "Write it as a page instead" button.
- [X] T038 [P] [US1] Create `editor/views/header.js`, the `header` view (order 2). Move `Editor.form`'s title, type buttons, prose box, non-effects fields, "Your own fields" and "Add more" from `editor/forms.js`, unchanged for now. Leave out the actions section and `on-*` fields.
- [X] T039 [P] [US1] Create `editor/views/actions.js`, the `actions` view (order 3). Move `actions()`, `effects()`, `control()`, `amounts()`, `VERBS`, `START` and `WORDS` from `editor/forms.js`. Render the actions list (for game, location and scene) followed by every `on-*` list for the type, with today's labels.
- [X] T040 [US1] Add the tab bar to `editor/app.js` and `editor/index.html`:
  - A `role="tablist"` in the main bar, replacing the "Show file text" button. Left and right arrow keys move between tabs.
  - Build the `ctx` object exactly as in [contracts/views.md](contracts/views.md).
  - Remember the last view per document type in memory (`state.lastViewByType`). Open documents in it when it applies, else the first view that applies.
  - When `doc.error` is set, force `text`, disable the other tabs, and give them a tooltip with the reason.
  - Honour `state.focus`: scroll the matching control into view, add a brief highlight class, then clear it.
  - Add tab styles to `editor/editor.css`.
- [X] T041 [US1] Update `editor/index.html` script tags: add `controls.js`, `views.js` and `views/*.js` in dependency order, and remove `forms.js`. Then delete `editor/forms.js` after confirming with a search that nothing references `Editor.form`, `Editor.KINDS` or other `forms.js` names that were not moved. Move `Editor.KINDS` to `editor/schema.js` if still needed by `app.js`.
- [X] T042 [US1] Run quickstart §2 rows 1–3 by hand in Chrome or Edge, and fix anything that differs.

**Checkpoint**: US1 works on its own as the MVP. All suites are green.

---

## Phase 4: User Story 2 - Edit actions with seekers instead of typed names (Priority: P1)

**Goal**: the Actions view shows restrictions and steps in plain words. Flags, stats, items,
lore and places are picked through seekers. The flag-seeker and stat-seeker show every use
before confirming.

**Independent Test**: in `places/market`, add an action that requires `met-peddler`, changes Coin
and Food, and goes to `places/road`, without typing a name. Problems do not grow, and play test
works (quickstart §2 rows 4–6).

### Tests for User Story 2

- [X] T043 [P] [US2] Add to `tests/views.test.js`:
  - `Editor.applyStatChoice(list, index, result)` follows research R8. A single-entry `stats` step with mode `set` becomes `set`. A multi-entry step moves the entry to an adjacent step of the other verb, created if missing. An existing key is updated in place.
  - The Actions view of `woods/clearing` renders the two-level nested branch, with plain-word summaries from `Editor.words`.

### Implementation for User Story 2

- [X] T044 [US2] Add the flag-seeker extras to `editor/seekers.js`:
  - list rows show counts of set, cleared and checked;
  - flags with warnings (checked but never set, set but never checked) are marked;
  - when the filter matches nothing, offer "Use new flag *x*", which returns `{ name: x }`.
- [X] T045 [US2] Add the stat-seeker extras to `editor/seekers.js`:
  - the detail pane shows description, start, min, max and display, using the engine defaults when absent, plus a warning when the stat has no `step`;
  - an add/set toggle (from the `mode` option) and an amount box (from `amount`) that is checked with `Engine.parseExpression` and blocks confirming while unreadable;
  - the result is `{ name, mode, amount }`.
- [X] T046 [US2] Seekers in the steps of `editor/views/actions.js`:
  - `flag`, `unflag` and `unlock` controls get a "Choose…" button that opens the matching seeker;
  - the `stats` and `set` rows open the stat-seeker, and the result is written with `Editor.applyStatChoice`, implemented and exported here;
  - `gain`, `lose`, `learn`, `go`, `open`, `close` and `connect` name fields open the item, lore or place seeker, replacing the name only in that step;
  - typing stays possible everywhere.
- [X] T047 [US2] Show steps and conditions in plain words in `editor/views/actions.js`:
  - every step shows its `Editor.words.effect` summary;
  - every condition (action `if`, `if` steps) shows the text and its `Editor.words.condition` phrase;
  - below each condition, a chip for each flag, stat, item, lore entry and place it references opens that entity's seeker in survey mode. Take the references from `Editor.refs.usesIn(path)` where the trail matches.
  - The `blocked`, `once` and `free` controls stay as they are.
- [X] T048 [US2] Make every nesting level editable in `editor/views/actions.js`: add "↑", "↓" and "✕" to every step at every level, and keep the "+ Then what happens?" adder inside `then` and `else`. Branches are visibly indented with a side rule in `editor/editor.css`.
- [X] T049 [US2] Run quickstart §2 rows 4–6 by hand and fix anything that differs. Time rows 4 (under 15 s, SC-001) and 5 (under 2 min, SC-002).

**Checkpoint**: US1 and US2 both work. All suites are green.

---

## Phase 5: User Story 3 - Read and edit the header as fixed and optional attributes (Priority: P2)

**Goal**: the Header view groups attributes into Fixed, Optional (offered as additions) and Your
own. Name attributes use seekers, and bag draws show what they draw from.

**Independent Test**: open one document of each type in `game-example`. Check the groups, add
and remove an optional attribute, and confirm that an unchanged document stays byte-identical
(quickstart §2 rows 7–8).

### Tests for User Story 3

- [X] T050 [P] [US3] Add to `tests/views.test.js`:
  - The Header view of `stats/coin` lists start, min, max and display under Fixed. The absent max and display show "none" and "number".
  - `places/market` offers `step`, `tags`, `available` and `on-turn` as additions, not as fields.
  - The unknown key `home` on `origins/smith` appears under Your own.
  - Changing the type of `items/pass` to `stat` keeps `kind` listed as a kept attribute.

### Implementation for User Story 3

- [X] T051 [US3] Rebuild the groups in `editor/views/header.js` from `Engine.schema.keys(type)` and `editor/schema.js`:
  - Fixed attributes are always shown. When absent, the control shows the engine default from `Engine.schema` as a placeholder ("engine uses: …").
  - Absent optional attributes are pills under "Add more". A present one has a remove button, which deletes the key.
  - Keys known to neither schema appear under "Your own", edited with `Controls.raw`, and are never dropped.
- [X] T052 [US3] Seekers and bags in `editor/views/header.js`:
  - attributes with role `names` (`start`, `adjacent`, `exits`, `entrance`, `choices`) open the place or document seeker and write the confirmed name;
  - a value that is a bag command (`Engine.isCommand`, then `Engine.parseCommand`) shows the bag name, the count, any tag filter, and the bag's members from `Editor.refs.entity("bag", …)`, plus an "Edit as text" toggle.
- [X] T053 [US3] Handle type changes in `editor/views/header.js`: after the type changes, keys valid for the old type but not the new one are listed under "Kept from before", each with a remove button, until removed.
- [X] T054 [US3] Add the comment-loss warning (research R10) in `editor/controls.js` `put()`, through a hook in `Editor.changed`. On the first edit that makes `meta` differ from `original`, when `doc.head` matches `/^\s*#\s/m` and `!doc.commentWarned`, ask: "Changing this header removes its # comments. Continue?". Yes sets `doc.commentWarned = true`. No restores `doc.meta = structuredClone(doc.original)` and redraws.
- [X] T055 [US3] Run quickstart §2 rows 7–8 by hand and fix anything that differs.

**Checkpoint**: US1–US3 work. All suites are green.

---

## Phase 6: User Story 4 - See and walk the map of connected places (Priority: P2)

**Goal**: a Map view centred on the current document. It shows typed, directed links and random
bag nodes, and clicking a node walks the map, with a breadcrumb to step back.

**Independent Test**: in `game-example`, walk village → road → gate → woods → hollow by clicks
alone. Every link shown exists in the files, and every place link in the files is shown
(quickstart §2 rows 9–11).

### Tests for User Story 4

- [X] T056 [P] [US4] Add to `tests/refs.test.js`:
  - `graph.around("places/road")` has a `oneway` link to `places/gate` and `goes` links labelled "Travel on" and "Watch the sky" to bag nodes `bag:events` and `bag:events#weather`. Expanding `bag:events` adds 3 `possible` links.
  - `places/village` ↔ `places/market` is `both`.
  - `woods` has an `entrance` link to `woods/clearing`.
  - `connect` gives a `joined` link village ↔ hollow.
  - Market's "Go home" link is `dynamic`.
  - A synthetic node with 15 neighbours shows 12 plus "+3 more".
- [X] T057 [P] [US4] Add to `tests/views.test.js`: the map view applies to locations, scenes, `woods` (the section) and `game.md`, but not to `items/bread`. The walk trail truncates when a node is revisited (`a → b → c → b` gives `[a, b]`).

### Implementation for User Story 4

- [X] T058 [US4] Create `editor/views/map.js`, registering the `map` view (order 4) with the applies rule from [contracts/views.md](contracts/views.md).
  - Render `Editor.refs.graph.around(centre, expanded)`: the centre node in the middle, incoming links on the left half of a ring, outgoing on the right, both-way ones by order.
  - Nodes are `<button>`s placed absolutely over one `<svg>` that draws only lines and arrowheads. Each link kind gets a distinct line style (solid both, arrow one way, dashed goes to, dotted joined), plus a text label, so colour is not the only signal.
- [X] T059 [US4] Add the walk to `editor/views/map.js`:
  - map walk state (`centre`, `trail`, `expanded`) per data-model.md "Map walk", kept for the session;
  - clicking a node recentres it and pushes it onto the trail, truncating on revisit;
  - a breadcrumb of the trail steps back;
  - each node has an "Open" action (`ctx.open(key)`), and bag nodes have "Show possible destinations" to toggle `expanded`.
- [X] T060 [US4] Add link details and markers to `editor/views/map.js`:
  - selecting or hovering a link shows its kind, source label, and condition, from the target's `access`/`hidden` or the action's `if`, via `Editor.words.condition`;
  - dynamic destinations show "Decided during play: {{…}}";
  - nodes that are not `reachable` are marked "Unreachable", and `deadEnd` nodes are marked "No way onward".
- [X] T061 [US4] Add an accessible text list of the same links beside the map in `editor/views/map.js` (kind, direction, destination, condition), plus map styles in `editor/editor.css`. Node buttons have accessible names such as "Road, one-way exit from here".
- [X] T062 [US4] Run quickstart §2 rows 9–11 by hand and fix anything that differs (SC-004).

**Checkpoint**: US1–US4 work. All suites are green.

---

## Phase 7: User Story 5 - Seekers for items, lore, places and permanent unlocks (Priority: P3)

**Goal**: every seeker kind shows complete details and warnings, and any seeker can be opened
from the toolbar to survey the whole game.

**Independent Test**: from the toolbar, open the item-seeker on `game-example`. Each item shows
where it is given, taken, used and checked, and following a use opens the right document
(quickstart §2 row 12).

### Tests for User Story 5

- [X] T063 [P] [US5] Add to `tests/refs.test.js`:
  - item `bread` uses: gives (scribe, market), takes (fox), checks (fox `has(bread)`, clearing `has(bread)`), defines;
  - lore `the-gate`: teaches (scribe, market), checks (gate `hidden`), links (village prose);
  - unlock `lamplighter`: unlocks (clearing), checks (scribe `available`);
  - the broken lore entry and item carry "never taught or linked" and "never given".

### Implementation for User Story 5

- [X] T064 [US5] Add item, lore, place and unlock details to `editor/seekers.js`:
  - items show kind, use label, passive bonuses, and the warning "never given";
  - lore shows the warning "never taught or linked";
  - places and scenes show type, reachable and dead-end markers;
  - unlocks show where they are unlocked and checked.
- [X] T065 [US5] Add a "Seek" menu to the toolbar in `editor/index.html` and `editor/app.js`. Its entries are Flags, Stats, Items, Lore, Places and Unlocks, each calling `Editor.seek(kind, { pick: false })`.
- [X] T066 [US5] Run quickstart §2 row 12 by hand and fix anything that differs.

**Checkpoint**: all user stories work on their own. All suites are green.

---

## Phase 8: Polish & cross-cutting concerns

- [X] T067 Problems open in the right view (FR-034):
  - extend `Engine.problems.add(message, where, at)` in `engine/core.js` with an optional third argument (`{ trail }`), ignored by the duplicate check;
  - pass the walker trail from `engine/check.js`;
  - in `editor/app.js`, open each clicked problem with `Editor.reveal({ path, trail, view })`, mapping the trail to a view as in data-model.md Location `view`;
  - `tests/check.test.js` still compares only `message` and `where`.
- [X] T068 [P] Update `GUIDE.md`. Rewrite "The editor" section for the tabs (Text, Header, Actions, Map, List), the seekers and the Seek menu, the map walk, and the comment warning. Point to `game-example/` as the copyable example and to `/tests/` for checking. Do not mention or change `Games/`.
- [X] T069 [P] Accessibility pass over `editor/views/*.js`, `editor/seekers.js` and `editor/editor.css`:
  - every control reachable by Tab, with a visible focus outline and an accessible name;
  - tabs, listbox and map buttons work by keyboard alone;
  - warnings use text or icons, never colour alone.
- [X] T070 Performance spot-check (SC-005), with no repository changes:
  - in the session scratchpad, build a copy of `game-example` with its documents duplicated to 200 or more under renamed folders;
  - open it in the editor and measure, with `performance.now()` logged in the console, the tab switch and the post-edit refresh (index, problems, view). Both must be under 500 ms.
  - Optimise `editor/refs.js` or the view render only if they are not.
- [X] T071 Clean-up: no dead code, no commented-out code, no `console.log`. Every new file has its purpose comment, and `editor/forms.js` is gone.
- [X] T072 Final check:
  - all suites green in the browser and through `tests\headless.ps1`;
  - quickstart.md §2 rows 1–13 pass by hand;
  - `git status` shows changes only in `engine/`, `editor/`, `tests/`, `game-example/`, `index.html`, `GUIDE.md` and `specs/`, and nothing under `Games/`.

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none. T014–T015 depend on T006–T013.
- **Foundational (Phase 2)**: depends on Setup and blocks all stories.
  - The baseline (T016, T017) and the suites (T018–T021) come before the checker rewrite (T024).
  - T022 comes before T023, which comes before T024.
  - T027 and T028 depend on T023. T031 depends on T027. T032 depends on T027 and T031.
- **US1 (Phase 3)**: depends on Foundational. T034 and T035 come before T036–T039, which come before T040 and T041.
- **US2 (Phase 4)**: depends on US1 (it edits `editor/views/actions.js`).
- **US3 (Phase 5)**: depends on US1 (it edits `editor/views/header.js`). Independent of US2.
- **US4 (Phase 6)**: depends on US1 (tab bar and registry) and on T027 (graph). Independent of US2 and US3.
- **US5 (Phase 7)**: depends on Foundational T031. Independent of US2–US4, except that the step-level seekers it relies on are wired in T046.
- **Polish (Phase 8)**: after the stories you intend to ship.

### Story completion order

`Setup → Foundational → US1 (MVP) → { US2, US3, US4 } in any order or in parallel → US5 → Polish`

### Within each story

Write the tests first and see them fail, then implement, then run the quickstart rows by hand.

---

## Parallel Examples

**Phase 1**, after T001:

```text
T002 tests/runner.js        T003 tests/fixtures.js      T005 tests/headless.ps1
T006 game.md   T007 scenes+origins   T008 stats   T009 places
T010 woods     T011 events           T012 items   T013 lore+list
```

**Phase 2**, before the checker rewrite:

```text
T016 tests/broken/   T018 engine.test.js   T019 games.test.js   T020 roundtrip.test.js   T021 check.test.js
```

and after T027/T028: `T029 refs.test.js` and `T030 words.test.js`.

**User Story 1**, after T034 and T035:

```text
T036 views/text.js   T037 views/list.js   T038 views/header.js   T039 views/actions.js
```

**After US1**, by separate people or sessions:

```text
US2: views/actions.js + seekers.js (flag/stat)
US3: views/header.js + controls.js
US4: views/map.js
```

US2 and US5 both edit `seekers.js`. Do T044 and T045 before T064.

---

## Implementation Strategy

### MVP first (User Story 1 only)

1. Phase 1: harness and `game-example`.
2. Phase 2: engine walker and schema with checker parity, the index, words and the seeker dialog.
3. Phase 3: the US1 tabs over the split views.
4. **Stop and check**: all suites pass, and quickstart rows 1–3 pass. The editor is already
   clearer, with focused tabs instead of one long form.

### Incremental delivery

1. US2: seekers in actions, the core value of "connect loose parts".
2. US3: the header groups.
3. US4: the map.
4. US5: the full seeker set and the survey menu.
5. Polish.

Each step leaves all suites green and the earlier stories working.

---

## Notes

- [P] means different files with no unfinished dependency. Two tasks touching the same file are
  never [P].
- Commit after each task or logical group. Commit only when asked, and never stage `Games/`.
- Run the full test page after every task. The roundtrip and check suites are the safety net
  for Principle V and for the checker refactor.
