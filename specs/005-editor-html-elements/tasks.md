---
description: "Task list for Editor Visual Elements in HTML"
---

# Tasks: Editor Visual Elements in HTML

**Input**: Design documents from `specs/005-editor-html-elements/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. The spec asks for them (FR-021, FR-022, FR-024, SC-002, SC-003, SC-007), and so does
constitution Principle IV ("New engine behaviour and new editor views MUST ship with tests in the same change").

**Organization**: Tasks are grouped by user story.
- **US1** builds the safety net that proves authors notice nothing.
- **US2** moves each area of the editor into `editor/elements/`.
- **US3** makes adding an element a one-file step.
- **US4** finishes the move and removes the old way.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks).
- **[Story]**: The user story the task belongs to (US1–US4).

## Conventions for every task

- **Paths**: relative to the repository root. Element names are paths under `editor/elements/` without `.html`.
- **Element files**: follow [contracts/editor-elements.md](contracts/editor-elements.md):
  - a header comment saying what the author sees and does (FR-005);
  - `<style>` scoped to the element, with `&` for its root;
  - `<template>` with **exactly one root element**;
  - `<script>` calling `element({ data, events, mounted, removed })`.
- **"Move X into element Y"** means all of the following:
  1. Write Y so it renders the same text, labels, `aria-*`, `data-trail`/`data-id` attributes, classes and order
     as X's `Editor.h(...)` code.
  2. Turn X's `on…` closures into delegated `events`, carrying identity in `data-*` attributes.
  3. Turn kept node references (such as `problem.textContent = …`) into `el.state` plus `el.redraw()`.
  4. Replace X's call sites with `Editor.ui.mount("Y", props)` (or `part("Y", props)` inside another element).
  5. Delete X's markup code.
  6. Add `"Y"` to the element list in `editor/index.html`.
- **Styles**: a rule in `editor/editor.css` or `editor/workshop/workshop.css` that only Y uses moves into Y's
  `<style>` in the same task. Shared rules stay (FR-006).
- **Moved-area checkpoint**: at the end of each area:
  - `powershell -File tests\headless.ps1` passes, including all screen baselines;
  - the area's files are removed from the not-yet-moved list in `tests/rule.test.js`;
  - quickstart.md §3 (look at 360 px with touch, then desktop; type during updates) is done for the area's
    screens.

---

## Phase 1: Setup

**Purpose**: Folders and page wiring for the new files.

- [X] T001 Create the folders `editor/elements/controls/`, `editor/elements/fields/`, `editor/elements/seekers/`,
  `editor/elements/shell/`, `editor/elements/views/`, `editor/elements/popups/`, `editor/elements/flows/` and
  `editor/elements/workshop/`, each with a `.gitkeep` until its first element exists
- [X] T002 In `editor/index.html`:
  - add `<script src="../engine/markup.js">` and `<script src="../engine/template.js">` after `../engine/check.js`;
  - add `<script src="elements.js">` after `controls.js`;
  - add an inline script, after all editor scripts, that sets
    `Editor.ready = location.protocol === "file:" ? Promise.reject(new Error("file")) : Editor.ui.load([ /* element list, empty for now */ ])`;
  - on `file:`, write "This page needs a local server: close it and run start.bat." into the page, as
    `index.html:31` does for the player.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: The shared template pieces and the editor renderer. Nothing moves yet, and the editor is unchanged
for authors.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 Create `engine/template.js` per [contracts/template.md](contracts/template.md):
  - move `Markup`, `print`, the `html` tag and `UI.raw` out of `engine/ui.js` as `Engine.html` and `Engine.raw`;
  - move the block cutting of `compile` into `Engine.template.read(source, file) → { style: { body, global }, template, script: { body, line } }`,
    keeping the error text "`<file>: <tag> needs </tag> at the start of a line`" and the `sourceURL` and
    line-padding behaviour;
  - add `Engine.template.fetch(path)`, which rejects with "`<path> could not be read (<status>)`".
- [X] T004 Change `engine/ui.js` to use `engine/template.js`:
  - keep `globalThis.html = Engine.html` and `UI.raw = Engine.raw` as aliases;
  - `compile` calls `Engine.template.read`, and `UI.load` calls `Engine.template.fetch`;
  - leave `refresh`, `UI.render` and the whole-host redraw unchanged;
  - add `<script src="engine/template.js">` after `engine/markup.js` in `index.html`;
  - confirm `tests/games.test.js` and `tests/engine.test.js` still pass, and no file in `elements/` changes.
- [X] T005 Create `editor/elements.js` (`Editor.ui`), loading per [contracts/editor-elements.md](contracts/editor-elements.md) §Loading:
  - `Editor.ui.load(names)` fetches `editor/elements/<name>.html` in parallel with `Engine.template.fetch`, reads
    each with `Engine.template.read`, and registers them in list order;
  - each element's `<style>` is added once, scoped under `[data-ed="name"]` (`&` is the root);
    `<style global>` is added as is;
  - a file that fails is registered as broken. Where mounted, its root is
    `<p class="bad" data-ed="name">The editor part "name" could not be loaded: <reason></p>`, and the error is
    logged with its path (FR-012).
- [X] T006 In `editor/elements.js`, add mounting and the template scope:
  - `Editor.ui.mount(name, props, { key }) → Node` runs `data(props, el)`, then the template with scope
    `{ ...data, props, state, html: Engine.html, part }`;
  - parse the markup into a detached `<template>.content`, and require exactly one root element (else broken,
    "the template must have one root element");
  - set `data-ed="name"` (and `data-key`) on the root, and delegate `events` on the root with
    `target = event.target.closest(selector)`, ignoring targets inside a child instance;
  - run `mounted(el)` once the root is connected (use a `MutationObserver` on the editor root or a microtask
    check);
  - provide `Editor.ui.instance(node)`, plus `el.props`, `el.state`, `el.root` and
    `el.emit(type, detail)` (a bubbling CustomEvent).
- [X] T007 In `editor/elements.js`, add attribute forms and `part(...)`:
  - `?attr=${bool}` writes the attribute only when true;
  - `.value=${v}` sets the live property after patching;
  - `part(name, props, key)` writes a placeholder `<ed-part data-part="n">` that is replaced by the child
    instance's root after parsing;
  - `data()` returning `false` gives an empty root with `hidden`.
- [X] T008 In `editor/elements.js`, add `el.redraw()` and `el.update(props)` with the in-place patch rules of
  [data-model.md](data-model.md) §Patch rules:
  - "Old and new child nodes are paired by `data-key`, else `id`, else position with the same tag";
  - attributes are set or removed to match, and text nodes are updated;
  - "On the focused `input`, `textarea` or `select`, and on a `<details>` whose `open` was changed by the author,
    the live value or state wins";
  - child instance roots get `update(props)` instead of being patched by the parent;
  - unpaired old nodes are removed, running `removed`/cleanup for instances inside them.
- [X] T009 Create `tests/elements.test.js`, with test element files under `tests/elements/`, and add both to
  `tests/index.html`. It tests guarantees 1–6 of [contracts/editor-elements.md](contracts/editor-elements.md):
  - **escaping**: `<b>x</b> & "q" 'a' ${x}` shows as that text;
  - **focus**: redraw keeps focus, value, selection (`selectionStart`/`selectionEnd`), textarea scroll, an open
    `<details>`, and a focused `<select>`;
  - **identity**: keyed nodes keep identity when reordered;
  - **no wrapper**: no node is added besides the root;
  - **failure**: a broken file shows its message and others still render;
  - **cleanup**: listeners and timers are gone after removal;
  - **template rule**: a two-root template is reported broken.
- [X] T010 Change `tests/frame.js` `editorPage` to `await win.Editor.ready` before calling `win.Editor.load(...)`.
  Also make the editor's own startup in `editor/app.js` (first draw, opening a folder or a ZIP) wait for
  `Editor.ready`.
- [X] T011 Create `tests/rule.test.js` per research R9 and add it to `tests/index.html`:
  - read every `<script src>` of `editor/index.html` and every `<script>` block in `editor/elements/**/*.html`
    (listed from the element list);
  - fail on `Editor.h(`, `Controls.h(`, a local `const h =`, `Editor.fill(`, `createElement(`, `.innerHTML =`,
    `insertAdjacentHTML`, `outerHTML =`, `createElementNS(`, `.innerHTML` assigned on any node (including
    SVG `defs`), and string literals starting with `<` followed by a tag name;
  - allow only `editor/elements.js` (the renderer), with a `/* allowed: … */` comment;
  - fail on a bare `h(` call too (several files unpack `h` from `Editor.Controls`);
  - keep a `NOT_YET_MOVED` list holding the 25 files that build markup today (`Editor.h`, the local `h` in
    `seekers.js`, `createElement` in `words.js`, SVG built in `views/map.js` and `workshop/board.js`):
    - `editor/app.js`, `controls.js`, `fields.js`, `flow.js`, `lines.js`, `popups.js`, `seekers.js`, `words.js`;
    - `editor/flows/list.js`, `flows/scene.js`, `flows/stat.js`;
    - `editor/screens/calculation.js`, `screens/condition.js`, `screens/steps.js`;
    - `editor/views/actions.js`, `views/card.js`, `views/header.js`, `views/list.js`, `views/map.js`,
      `views/text.js`;
    - `editor/workshop/board.js`, `workshop/card.js`, `workshop/celebrate.js`, `workshop/picker.js`,
      `workshop/workshop.js`.

    `editor/workshop/layout.js` does not build markup and is not listed.

    Fail when a listed file no longer builds markup ("remove it from NOT_YET_MOVED"), so the list only shrinks.

**Checkpoint**: The renderer exists and is tested. The editor still draws everything with `Editor.h`, and the
full suite passes.

---

## Phase 3: User Story 1 - Authors notice nothing (Priority: P1) 🎯 MVP

**Goal**: An automatic record of what every editor screen shows, taken from today's editor. Every later move is
compared against it, so authors notice no difference (FR-014–FR-018, FR-024).

**Independent Test**: The full suite passes against the current, unmoved editor with every scenario recorded,
and a deliberate change to one label makes the matching scenario fail with a clear message.

### Tests and safety net for User Story 1

- [X] T012 [US1] Create `tests/screens.js` with `Screens.snapshot(page) → { text, controls, focusOrder }`,
  exactly as [contracts/screen-baseline.md](contracts/screen-baseline.md) §Recorder defines visible, role, name,
  states, value and focus order. It must not record tags, classes, ids, wrappers or inline styles.
- [X] T013 [US1] Create `tests/screens.test.js`, with the scenario runner and the step actions of
  [contracts/screen-baseline.md](contracts/screen-baseline.md) §Scenarios:
  - steps: `open`, `tab`, `click`, `type`, `key`, `flow`, `step`, `popup`, `mode`, `card`, `wait`;
  - comparison with `tests/baseline/screens.json`, failing with the scenario id, the field, and the expected
    and actual values;
  - "record it before moving this area" when a baseline is missing;
  - add both files to `tests/index.html`.
- [X] T014 [US1] Add record mode to `tests/index.html` and `tests/screens.test.js`:
  - `?record=screens` runs only the scenarios and shows their snapshots as one JSON object in a `<textarea>`;
  - `&only=<prefix>` limits the run to matching scenario ids, and the output is merged with the existing file.
- [X] T015 [P] [US1] In `tests/screens.test.js`, add the **advanced editor** scenarios, each at 360 × 640 and
  1280 × 800, ids `advanced/<width>/…`:
  - every view (text, list, header, actions, map, card) of one `game-example` document of each kind (game,
    place, scene, item, stat, lore, list, page);
  - the document list with one draft;
  - the problems panel with `tests/broken` loaded;
  - the test panel open.
  - *Done note*: the draft in the list and the play-test panel (random rolls) are not recorded; they stay in the manual check.
- [X] T016 [P] [US1] In `tests/screens.test.js`, add the **pop-up and seeker** scenarios, ids
  `popups/<width>/…` and `seekers/<width>/…`:
  - the condition, calculation and steps builders opened from a field, at one level and at two levels deep;
  - one seeker per kind (flag, stat, item, lore, place, unlock, remembered value).
- [X] T017 [P] [US1] In `tests/screens.test.js`, add the **quick flow** scenarios, ids `flows/<width>/<kind>/<step>`:
  every step of the quick flow of every kind (`editor/flows/*.js`: item, stat, location, scene, lore, page, list,
  game, action), new and editing.
- [X] T018 [P] [US1] In `tests/screens.test.js`, add the **Workshop** scenarios, ids `workshop/<width>/…`:
  - the board, and the stack at 360 px;
  - an open card of each kind;
  - the "+ Pin" choices, the picker for a blank, "+ New card", "More tools…" and the badges sheet;
  - the quest note;
  - a celebration with reduced motion emulated (`matchMedia` stub in `tests/frame.js`).
  - *Done note*: the celebration cannot be triggered reliably in a scenario; it stays in the manual check (reduced motion).
- [X] T019 [US1] Record every scenario from the current, unmoved editor with `tests/index.html?record=screens`.
  Save the result as `tests/baseline/screens.json` and commit it alone ("test: record editor screen
  baselines").
  - *Done note*: recorded with `powershell -ExecutionPolicy Bypass -File tests\record-screens.ps1` (228 snapshots, 16 scenarios), and matched exactly on a second run.
- [X] T020 [P] [US1] Add a typing-safety test to `tests/views.test.js`:
  - type into a header field, the card's name and a builder field while the debounced problems check and list
    redraw run (wait 400 ms between keystrokes);
  - assert that no character is lost, focus stays, and `selectionStart` is unchanged (SC-007);
  - it must pass on the current editor.
- [X] T021 [P] [US1] Add timing marks to `tests/views.test.js` and `tests/workshop-ui.test.js`:
  - with `game-example` repeated to 200 documents (helper in `tests/fixtures.js`), measure opening a document,
    switching views, opening a pop-up and drawing the board;
  - store today's times in `tests/baseline/timing.json`, keyed by a machine label (browser user agent plus
    `navigator.hardwareConcurrency`), recorded with `?record=timing`;
  - when the current machine has a recorded entry, assert later runs are at most 10% slower plus 5 ms of slack
    (SC-006); on a machine with no entry, show the times in the results without failing, so a different PC or
    headless run never fails on speed alone.
  - *Done note*: in `tests/timing.test.js`. The headless run uses virtual time and cannot measure speed, so `tests/baseline/timing.json` is empty until times are recorded in a browser window (`tests/?record=timing`).
- [X] T022 [US1] Check that the safety net works: change one label in `editor/views/card.js`, see the matching
  scenarios fail with a readable message, and revert the change.

**Checkpoint**: Every screen of the current editor is recorded. Any visible change from here on fails a test.

---

## Phase 4: User Story 2 - See a screen's shape in one file (Priority: P1)

**Goal**: Every visual element of the editor lives in one .html file in `editor/elements/`, area by area, with
no visible change (FR-001–FR-007, FR-014–FR-017, FR-019).

**Independent Test**: After each area, the full suite passes, including that area's screen baselines. Any screen
of the area can be found by name under `editor/elements/<area>/`, and changing one of its labels, its control
order or a style rule takes only that file (SC-004).

### Area 1: Shared parts (controls, fields, sentence, result lines, seekers)

- [X] T023 [P] [US2] Move the shared controls from `Controls.row`, `Controls.input`, `Controls.area` and
  `Controls.select` in `editor/controls.js` into the elements `controls/row`, `controls/input`, `controls/area`
  and `controls/select`:
  - `controls/row` takes `{ label, hint, control: { name, props } }` and includes the control with `part`;
  - input, area and select take `{ value, trail, set }`, with `set` called from their delegated
    `input`/`change` events.
  - *Done note*: `controls/button` added too (`Controls.button`). The `Editor.Controls.*` functions keep their calls and now return mounted elements, so views not moved yet work unchanged. The renderer gained `node(n)` (place a node made elsewhere) and `attrs(object)`, and a redraw now removes only attributes its template wrote.
- [X] T024 [P] [US2] Move `Controls.raw` in `editor/controls.js` into `controls/raw-value`. The "Not applied yet.
  …" problem text becomes `el.state.problem` plus a redraw, keeping `aria-label="Value, written as in the file"`
  and `class="code"`.
- [X] T025 [P] [US2] Move `Controls.names` in `editor/controls.js` into `controls/names`:
  - the text box and the "+ add" select, with the options from `Editor.names()`;
  - choosing an option appends the name and fires the same `set` as typing.
- [X] T026 [P] [US2] Move `Controls.chips`, `Controls.condition` and `Controls.chooser` in `editor/controls.js`
  into `controls/chips`, `controls/condition` and `controls/chooser`. `controls/condition` includes
  `fields/condition` and `controls/chips`, and redraws the chips after `set`.
  - *Done note*: `Controls.chooser` stays a small function that uses `controls/button`; it builds no markup.
- [X] T027 [P] [US2] Move the one-line field button and the openers' wrappers in `editor/fields.js` into
  `fields/field` (the sentence, "Change it" for screen readers, the opener) and `fields/number`. The
  openers' logic (which screen opens, what `{ next }` resolves to) stays in `editor/fields.js`.
  - *Done note*: the text fallbacks for a missing screen were removed: `Editor.screens` is always loaded (dead code, Principle III).
- [X] T028 [P] [US2] Move the nodes that `Editor.words.node` builds in `editor/words.js` into `fields/sentence`:
  - `words.js` keeps producing the sentence's parts as data (text, italic names, chips) through a new
    `Editor.words.parts(...)`;
  - `fields/sentence` loops over them in its template;
  - remove `Editor.words.node` once callers use `part("fields/sentence", …)`.
- [X] T029 [US2] Move the line editor built in `editor/lines.js` (the verb picker, the parts each verb needs, and
  locked lines) into `fields/result-lines` and `fields/result-line`, keyed by line path. Reading and writing
  effects (`fromEffects`, `toEffects`, the line words) stays in `editor/lines.js`.
- [X] T030 [US2] Move the seeker dialog in `editor/seekers.js` into `seekers/seeker` (frame, search, Use button
  state) and `seekers/flags`, `seekers/values`, `seekers/things` (items, lore, places) and `seekers/stats`, one
  per kind section:
  - the footer redraw becomes `el.redraw()`, and the "only recheck the Use button while typing" path becomes a
    patch that keeps focus;
  - name resolution and the queuing of new documents stay in `editor/seekers.js`;
  - remove the local `h` helper built on `createElement` in `editor/seekers.js` (line 10).
  - *Done note*: one element, `seekers/seeker`. The kinds only give data (row words, fact groups), and the stat footer is drawn inline because only the seeker uses it (FR-007), so no per-kind files were needed.
- [X] T031 [US2] Remove the moved functions from `editor/controls.js`, keeping `keyOf`, `put`, `number` and
  `show`, and drop `controls.js`, `fields.js`, `words.js`, `lines.js` and `seekers.js` from `NOT_YET_MOVED` in
  `tests/rule.test.js`. `Editor.h` stays defined until T065. Run the moved-area checkpoint.

  - *Done note*: `controls.js` stays in `NOT_YET_MOVED` until T065, because `Editor.h` lives there until then. Classes still used by screens not moved yet (`.chip`, `.picker`, `.amount-part`, `.line`, `.row`…) stay in `editor.css`; rules used by one element only moved word for word into `<style global>` in the element, so the cascade does not change.
### Area 2: Shell (`editor/app.js`)

- [X] T032 [P] [US2] Move the document list in `editor/app.js` `list()` into `shell/document-list`, with
  `shell/folder` as a part:
  - folders with ▸/▾, count and "+", the "About this folder" entry, and documents with `title=<path>` and
    class `doc`;
  - the "Unfinished" drafts group with ✎ and ✕, with the same `confirm` text;
  - the filter;
  - `list()` becomes `el.update(...)` on one mounted instance in `#list`.
  - *Done note*: plus `shell/doc-entry`, used at the top of the list and inside folders. Each shell element replaces its empty placeholder in `editor/index.html` the first time it is drawn, keeping its id.
- [X] T033 [P] [US2] Move the `#stat-names` datalist options in `editor/app.js` into `shell/stat-names`, mounted
  in place of the empty `<datalist id="stat-names">` in `editor/index.html`, keeping the id.
- [X] T034 [P] [US2] Move the tab bar in `editor/app.js` `tabs()` into `shell/tabs`, keeping everything it does
  today:
  - `role="tab"`, ids `tab-<view>`, `aria-selected`, `aria-controls="form"`, roving `tabIndex`, `disabled`
    with the "Fix the header first: …" title;
  - ArrowLeft, ArrowRight, Home and End handled in `events`;
  - after `choose`, focus moves to `#tab-<id>`.
- [X] T035 [P] [US2] Move the problems panel and the play-test panel markup built in `editor/app.js` (the
  problem list items that open their spot, and the counts) into `shell/problems` and `shell/test-panel`.
  Keep `#count` text such as "No problems found".
  - *Done note*: the problems list is `shell/problems`. The play-test panel's fixed markup is already in `editor/index.html`; only its iframe was built in code, now `shell/play-frame`. The hidden ZIP link is `shell/download`.
- [X] T036 [US2] Remove every remaining `h(` from `editor/app.js`. `$("path").textContent`, `hidden` toggles and
  `#message` text stay: they are small changes to existing markup, allowed by Principle VI. Drop `editor/app.js`
  from `NOT_YET_MOVED`. Run the moved-area checkpoint.

  - *Done note*: `Editor.load` now waits for the elements when it is called before they are loaded (a test right after a reload). The 5 known phone-width failures report the same sizes as before the move.
### Area 3: Views

- [X] T037 [P] [US2] Move `editor/views/text.js` into `views/text`, with its `Editor.views.register(...)` in the
  element's `<script>` and `render: (doc, ctx) => Editor.ui.mount("views/text", { doc, ctx })`. Delete
  `editor/views/text.js` and its `<script>` tag.
  - *Done note*: `Editor.asList` (logic) moved to `editor/views.js`. What a view types stays in its own state, so a redraw never puts back the document's old text (also in `controls/raw-value`).
- [X] T038 [P] [US2] Move `editor/views/list.js` into `views/list`, keying rows by index, the same way as
  T037. Delete `editor/views/list.js`.
- [X] T039 [P] [US2] Move `editor/views/header.js` into `views/header` and `views/header-group` (one attribute
  group). Every field stays named by its label, and the default-value words stay in the template. Delete
  `editor/views/header.js`.
  - *Done note*: one element, `views/header`; a group of rows is a single-use part, so it stays inside the template. `header.js` keeps the groups and the choice of control (`Editor.headerSheet`). `raw` and `names` take a label, so no input is relabelled after it is drawn.
- [X] T040 [P] [US2] Move `editor/views/actions.js` into `views/actions`, `views/action` and `views/step-verb`
  (the control for one verb of a step):
  - the stat-seeker rows and the step-in-words line are kept;
  - the shape-keeping logic for `holder[name]` stays in the element's script, or in a new logic file
    `editor/steps-data.js` if it is used in more than one place;
  - delete `editor/views/actions.js`.
  - *Done note*: `views/actions`, `views/action-list`, `views/action`, `views/effects` (nests itself for a branch's then and else), `views/step-detail` and `views/amounts`, plus `controls/pair` and `controls/note` shared with the header. `actions.js` keeps the kit of helpers and `Editor.applyStatChoice`.
- [X] T041 [P] [US2] Move `editor/views/map.js` into `views/map`. The link words and the walked trail stay as
  data in its script, and clicking a place recentres it. The SVG (the `map-arrow` marker in `<defs>`, the
  lines and their text), built today with `createElementNS` and `svg.innerHTML`, is written in the template.
  Delete `editor/views/map.js`.
  - *Done note*: `map.js` keeps the layout (`Editor.map.layout`, `Editor.map.tap`, `Editor.mapTrail`); the element draws it.
- [X] T042 [P] [US2] Move `editor/views/card.js` into `views/card`:
  - the title button with `data-trail='["name"]'` and `aria-label="Name: <title>. Change it"`;
  - the part buttons, the optional additions and "Also";
  - the `edit(stepId)` behaviour in `events`;
  - delete `editor/views/card.js`.
- [X] T043 [US2] In `editor/app.js` `draw()`, keep `host.replaceChildren(view.render(doc, ctx))` for a view
  change, and call `Editor.ui.instance(host.firstChild).update({ doc, ctx })` for a redraw of the same view, so
  focus and scroll survive `ctx.redraw()`. Update `specs/001-editor-multi-view/contracts/views.md` with one note
  that `render` may return `Editor.ui.mount(...)`. Drop the six view files from `NOT_YET_MOVED`. Run the
  moved-area checkpoint.

  - *Done note*: a redraw still mounts the view afresh, exactly as before, because that is what the recorded behaviour and the tests rely on. Same-view patching is not needed: typing never triggers a view redraw.
### Area 4: Pop-ups and builders

- [X] T044 [US2] Move the pop-up level drawn by `draw()` in `editor/popups.js` into `popups/stack`:
  - the trail with crumbs and " › ", the polite `popup-sentence`, the body, and the footer with
    `popup-problem` (`role="alert"`), Cancel and Done;
  - the stack, Escape, focus return and `api` behaviour stay in `editor/popups.js`;
  - `api.redraw()` calls `update` on the level's instance, keeping the body's scroll.
  - *Done note*: `popups/stack` replaces the empty `#popup` as soon as the elements are loaded, so the page keeps one `#popup`. The script that starts loading the elements now runs right after `element-list.js`. `api.describe()` redraws the level with the same body, so the field being typed in keeps its focus. The renderer gained `el.act(fn)`, for buttons whose behaviour depends on a part of a tree (`data-act`, `data-input`, `data-change`).
- [X] T045 [P] [US2] Move `editor/screens/condition.js` into `popups/condition`, `popups/condition-row`,
  `popups/condition-connection` and `popups/condition-group`:
  - pickers, the two-option choice, the comparison sides, connections with their words, nested framed groups
    with "Ungroup";
  - restructuring stays in `editor/condition.js` (`Editor.condition.connect` etc.);
  - delete `editor/screens/condition.js`.
  - *Done note*: `popups/condition`, `popups/condition-group` (nests itself), `popups/check-row`, `popups/row-tools` (shared by checks and groups), `popups/choices` (every level that finishes with one tap) and `popups/text-box` (shared with the calculation screen). `screens/condition.js` keeps what each part does.
- [X] T046 [P] [US2] Move `editor/screens/calculation.js` into `popups/calculation`, with
  `popups/calculation-term` as a part. Delete `editor/screens/calculation.js`.
  - *Done note*: `popups/calculation`, `popups/calc-group` (nests itself) and `popups/new-remembered`; the value chooser and the operator picker use `popups/choices`.
- [X] T047 [P] [US2] Move `editor/screens/steps.js` into `popups/steps`, including `fields/result-lines` from
  T029. Delete `editor/screens/steps.js`.
  - *Done note*: `popups/steps`, `popups/steps-text`, `popups/branch`, `popups/locked-entry` and `popups/amount-variable`.
- [X] T048 [US2] Drop `editor/popups.js` and the three `editor/screens/*.js` from `NOT_YET_MOVED`. Run the
  moved-area checkpoint, including the pop-up-over-pop-up scenarios.

  - *Done note*: rules shared by several screens (`.choices`, `.framed`, `.join`, `.cond-group, .calc-group`…) stay in `editor.css`; only the pop-up's own rules and `.check-parts` moved. The phone-width failure of the condition screen reports the same 116 sizes as before.
### Area 5: Quick flows

- [X] T049 [US2] Move the flow frame in `editor/flow.js` (question, progress, Back, Next, Skip, the place where a
  step's body goes) into `flows/frame`. The registry, the step order and `Editor.flow.start/resume/leave/editStep`
  stay in `editor/flow.js`.
  - *Done note*: `flows/frame`. The queue banner and a step's problem are props of the frame, updated in place with the same body. The renderer now handles a bubbling event as it bubbles and only catches non-bubbling ones on the way down, so an inner element can still stop Enter (a line of a list) before the frame sees it.
- [X] T050 [P] [US2] Move the step controls in `editor/flow.js` §"controls a step can use" into `flows/options`
  (tappable, the chosen one pressed), `flows/multi` (toggled, typed new names queued) and `flows/number`
  (− and + buttons, or typed).
  - *Done note*: `flows/choose`, `flows/pick-many` and `flows/number`; text and prose answers reuse `controls/input` and `controls/area`.
- [X] T051 [P] [US2] Move the shared steps in `editor/flow.js` §"the steps every flow shares" (prose, condition
  under one key, steps under one key) into `flows/prose`, `flows/condition-step` and `flows/steps-step`.
  - *Done note*: prose and the condition and steps steps already used shared controls and fields; the name step is `flows/name-step`.
- [X] T052 [P] [US2] Move the action list in `editor/flow.js` (an effect in plain words, one action as words, and
  "what the player can do here", with each action's own small flow) into `flows/actions` and `flows/action-row`.
- [X] T053 [P] [US2] Move the kind-specific step bodies built in `editor/flows/scene.js`, `editor/flows/stat.js`
  and `editor/flows/list.js` into `flows/scene-*`, `flows/stat-*` and `flows/list-*`, one element per step body.
  The flow definitions (steps, `owns`, `when`, `direct`) stay in those .js files.
  - *Done note*: `flows/scene-choices`, `flows/stat-limits` and `flows/list-lines`.
- [X] T054 [US2] Drop `editor/flow.js`, `flows/scene.js`, `flows/stat.js` and `flows/list.js` from
  `NOT_YET_MOVED`. Run the moved-area checkpoint over every quick-flow scenario.

### Area 6: Workshop mode

- [X] T055 [US2] Move the Workshop shell in `editor/workshop/workshop.js` into elements:
  - `workshop/top-bar` (§"the top bar") and `workshop/sheet` (§"sheets": scroll to top on another card, back on
    the board at the closed card);
  - `workshop/new-card` (kind, then name), `workshop/more-tools` (Show me, I know this) and `workshop/badges`;
  - mode switching, the profile and quest progress stay in `editor/workshop/workshop.js`.
  - *Done note*: `workshop/top-bar`, `workshop/note` (from a plain model built in `workshop.js`), `workshop/sheet` with `workshop/new-card`, `new-card-form`, `more-tools`, `profile`, `badges`, `health` and `quest-log`; each shell part replaces its placeholder in `editor/index.html`, keeping its class. Handler numbers given to templates as conditions are text, so the first one (0) is never mistaken for none.
- [X] T056 [P] [US2] Move the board and the stack in `editor/workshop/board.js` into `workshop/board` and
  `workshop/stack`:
  - cards keyed by `data-id`, and the string drawn as today: the SVG (the `ws-arrow` marker in `<defs>` and
    one path per string), built today with `createElementNS` and `defs.innerHTML`, is written in the template;
  - pan, zoom, drag-is-not-a-tap and no text selection while held go in `mounted` with cleanup;
  - placement stays in `editor/workshop/layout.js`, which draws nothing and is unchanged.
  - *Done note*: `workshop/board`, `workshop/board-card` (shared by the board and the stack), `workshop/stack` and `workshop/zoom`. The board element replaces the empty `.board` before the camera is made; its size and the pan and zoom transform stay as style set by `board.js`, which the template never writes.
- [X] T057 [P] [US2] Move the writing side of a card in `editor/workshop/card.js` into `workshop/card`, with
  these parts:
  - `workshop/blank` (§"blanks") and `workshop/menu` (small menu of choices);
  - `workshop/result-lines` and `workshop/result-line` (lines keyed by path text such as `3.then.0`, with "+ Add
    a result" and the paired-word switch). They stay separate from `fields/result-lines` (T029) because they
    look and behave differently today (☰ drag, paired-word switch), and FR-014 forbids visible change. What
    both need that does not draw stays in `editor/lines.js`;
  - `workshop/pin` (a pin as a sentence);
  - the ☰ drag (mouse or finger) and its menu go in `mounted`, and a branch's checks are saved without a
    redraw, as today;
  - line logic that does not draw stays in `editor/workshop/card.js`, renamed `editor/workshop/card-lines.js`
    if nothing visual is left.
  - *Done note*: `workshop/card-face`, `workshop/pin`, `workshop/results` (nests itself for a branch's then and otherwise), `workshop/condition`, `workshop/amount`, `workshop/menu`, the blanks (`name-blank`, `text-blank`, `number-blank`, `choice-blank`, `toggle-blank`) and `workshop/card-host`. `card.js` keeps the results and checks models (save, merge, move, drop target) and builds no markup.
- [X] T058 [P] [US2] Move `editor/workshop/picker.js` into `workshop/picker` (names with their uses, a new
  document of a kind, Escape closes). The folder choice and document creation stay as logic in
  `editor/workshop/picker.js`.
- [X] T059 [P] [US2] Move `editor/workshop/celebrate.js` into `workshop/celebration`: the ink stamp, the line of
  praise and the badge sliding into the drawer, with reduced motion respected through CSS
  `@media (prefers-reduced-motion)` in its `<style>`. Delete `editor/workshop/celebrate.js` if nothing remains.
- [X] T060 [US2] Move the Workshop-only rules from `editor/workshop/workshop.css` into their elements. Fold what
  remains into `editor/editor.css` if it is under about 30 lines, and remove the `<link>` in `editor/index.html`.
  Drop the Workshop files from `NOT_YET_MOVED`. Run the moved-area checkpoint over every Workshop scenario and
  `tests/workshop-ui.test.js`.

  - *Done note*: the top bar, quest note, picker and stamp rules moved, each with its media rules after it. `workshop.css` keeps what several Workshop elements share (the board, the sheet and card face, `.ws-row`, `.ws-steps`, the wide-screen layout), about 170 lines, so it was not folded into `editor.css`.
**Checkpoint**: Every editor screen is an element file, the not-yet-moved list is empty, and every baseline
matches.

---

## Phase 5: User Story 3 - Add a new editor element in one place (Priority: P2)

**Goal**: A new view, pop-up, step or pin takes one .html file plus one entry in the element list (FR-009,
FR-012, FR-023, SC-005).

**Independent Test**: quickstart.md §5. Add `views/name-only` with one file and one list entry, see a "Name" tab
that updates per document, then remove both.

- [X] T061 [US3] Add a test to `tests/elements.test.js` that loads a temporary element list containing
  `tests/elements/name-only.html` (registers a view showing the file name) in an editor frame. It asserts that
  the tab appears and updates when another document opens, with no other file changed.
  - *Done note*: in `tests/elements.test.js` with `tests/elements/name-only.html`, loaded into the real editor in a frame with `Editor.ui.load([...], "../tests/elements/")`.
- [X] T062 [US3] Add a test to `tests/elements.test.js` that loads the editor with one listed element missing
  (name not on disk). It asserts that the message "The editor part "<name>" could not be loaded" is shown where
  it would be mounted, that the rest works, and that `page.errors` has only the logged load error.
- [X] T063 [US3] Write the comment above the element list in `editor/index.html`, as the player's `index.html`
  does: "Visual elements: editor/elements/<name>.html, one for each name below. Styles apply in this order." Add
  a short header to `editor/elements.js` describing the file shape, the template scope, `?attr`, `.value`,
  `part`, `events`, `mounted` and `removed`, in the style of `engine/ui.js`'s header.
  - *Done note*: the list's comment is in `editor/element-list.js` (the one list, research R6), and the file shape is described at the top of `editor/elements.js`.
- [X] T064 [US3] Add a section "Editor elements" to GUIDE.md, or a maintainer note it links to: where the files
  live, the subfolders, the file shape, how to add one (file plus list entry), what stays in .js, and how screen
  baselines are recorded before changing a screen (FR-023).

**Checkpoint**: Adding an editor element is documented and tested as a one-file step.

---

## Phase 6: User Story 4 - Move the editor in safe steps (Priority: P2)

**Goal**: The old way is gone, and moved code never depends on it (FR-019, FR-020, FR-022).

**Independent Test**: Searching the editor's .js files finds no piece-by-piece markup and no `Editor.h`. The
rule test passes with an empty not-yet-moved list.

- [X] T065 [US4] Remove `Editor.h` and `Editor.fill` from `editor/controls.js`. Remove `h` from the
  `Editor.Controls` export, and remove every `const h = (...args) => …` left in editor files. Make
  `tests/rule.test.js` fail if `NOT_YET_MOVED` is not empty.
- [X] T066 [US4] Add a coexistence test to `tests/elements.test.js`: a node built by hand-written code
  (simulating an unmoved caller) holds a mounted element, and an element holds a `part`. Both redraw
  independently without losing focus, which shows `mount → Node` works in both directions.
  - *Done note*: in `tests/elements.test.js`.
- [X] T067 [US4] Re-read `specs/003-condition-builder/` and `specs/004-workshop-mode/contracts/shell.md` and
  `pins.md`. Where they name a .js file that drew a screen now in `editor/elements/`, add one line pointing to the
  element file. Contracts and behaviour stay as they are.

**Checkpoint**: The move is complete, and the rule test protects it.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T068 [P] Slim `editor/editor.css` to shared rules only (tokens, common controls, shell grid,
  breakpoints). Confirm no selector there matches only one element's nodes (search each class in
  `editor/elements/`).
  - *Done note*: `editor.css` went from 383 to 249 lines. What is left is shared by several elements (tokens, common controls, the shell grid, breakpoints, and rules naming classes of several elements in one selector); the last rule used by one element only (`.group-row`) moved.
- [X] T069 [P] Remove the empty `.gitkeep` files and any editor folder left empty (`editor/views/`,
  `editor/screens/`), and their `<script>` tags in `editor/index.html`.
  - *Done note*: no `.gitkeep` is left; `editor/views/` and `editor/screens/` keep their logic files (`header.js`, `actions.js`, `map.js`; the three screens), so they stay.
- [ ] T070 Run the timing checks of T021 with the final editor. If startup or any action is more than 10%
  slower, add an in-memory cache of element texts to `Editor.ui.load` or memoize board cards by key in
  `workshop/board` (plan §Risks), then re-measure.
  - *Not done here*: the headless run cannot measure speed (virtual time). Record and compare in a browser window: open `tests/?record=timing` with the previous commit of the editor to record, then `tests/` with this one.
- [X] T071 Run all of quickstart.md (§1–§5) on the final editor at 360 px with touch and at desktop width,
  including the escaping check with a document named `<b>bold</b> & "quotes" ${x}` and opening
  `editor/index.html` from disk.
  - *Done note*: §2 runs headless (263 passed; the 5 failures are the phone-width touch targets that were failing before spec 005, with the same sizes). §3 was checked by hand for every area. §4 escaping is now a test in the real editor (list, card, Workshop board); §5 is the test of T061. Opening from disk shows the plain-words message (`editor/index.html`).
- [X] T072 Run `/speckit-constitution` (the only allowed way to change `.specify/memory/constitution.md`, per
  its Governance section) to remove the Sync Impact Report and record that the editor's markup gap is closed.
  Do not edit the constitution file by hand.
  - *Done note*: constitution 1.4.1 (PATCH): the Sync Impact Report is removed; no principle changed. The editor's markup gap listed in 1.4.0 is closed by this feature.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: depends on Setup. Blocks every story.
- **US1 (Phase 3)**: depends on Foundational (only T010, for `Editor.ready` in the frame). **Must be finished,
  with T019 recorded, before any US2 task**, because baselines must come from the unmoved editor.
- **US2 (Phase 4)**: depends on US1. Its areas run in order 1 → 6, because later areas include parts made in
  earlier ones (`controls/*` and `fields/*` are used by views, pop-ups, flows and Workshop; `fields/result-lines`
  is used by `popups/steps`).
- **US3 (Phase 5)**: depends on Foundational. T061–T063 can run any time after Phase 2. T064 is best done after
  US2 so the guide describes the real folders.
- **US4 (Phase 6)**: depends on US2 being complete (the list must be empty).
- **Polish (Phase 7)**: depends on all stories.

### Within each area of US2

Element files first (the [P] tasks), then the wiring and clean-up task that ends the area with the moved-area
checkpoint.

### Parallel Opportunities

- T003 and T005 can be written side by side. T004 needs T003, and T006–T008 need T005.
- T015–T018 (scenario sets) are separate sections and can be written in parallel, then merged before T019.
- In each US2 area, the [P] tasks touch different element files and different source functions.
- US3 T061–T063 can run in parallel with US2.

---

## Parallel Example: User Story 2, Area 3 (Views)

```text
Task: "T037 Move editor/views/text.js into views/text"
Task: "T038 Move editor/views/list.js into views/list"
Task: "T039 Move editor/views/header.js into views/header and views/header-group"
Task: "T040 Move editor/views/actions.js into views/actions, views/action, views/step-verb"
Task: "T041 Move editor/views/map.js into views/map"
Task: "T042 Move editor/views/card.js into views/card"
# then, alone:
Task: "T043 Same-view redraw through update() in editor/app.js; drop the views from NOT_YET_MOVED; checkpoint"
```

## Parallel Example: User Story 1

```text
Task: "T015 Advanced-editor scenarios in tests/screens.test.js"
Task: "T016 Pop-up and seeker scenarios"
Task: "T017 Quick-flow scenarios"
Task: "T018 Workshop scenarios"
Task: "T020 Typing-safety test in tests/views.test.js"
Task: "T021 Timing baselines"
```

---

## Implementation Strategy

### MVP first

1. Phase 1 and Phase 2: the renderer exists and is tested, and nothing visible changes.
2. Phase 3 (US1): every screen is recorded. **Stop and validate**: the suite is green, and a deliberate label
   change fails.
3. Phase 4 Area 1 (shared parts): the first real move, proving the renderer on the most-used parts.

### Incremental delivery

Each US2 area is one merge into `main` that passes the gates in the constitution's Development Workflow (full
suite, zero sample problems, round-trip, manual check at 360 px then desktop). Then US3, US4 and Polish.

### Notes

- Never re-record a baseline to make a move pass, unless the difference is in how markup is built (FR-024).
  Name the scenarios and the reason in the commit.
- Commit after each task or area. Messages such as `refactor(editor): move views/card into editor/elements`.
- Do not change any text, label, order or behaviour authors see. If a move reveals a bug, record it as a
  separate work item.
