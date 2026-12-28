# Research: Editor Visual Elements in HTML

Phase 0 of [plan.md](plan.md). Each decision resolves an open point of the Technical Context, using the
clarifications in [spec.md](spec.md) (2026-12-28).

## What is there today

- **Editor**: about 8,800 lines in `editor/**/*.js`. 25 files build screens in code: most with
  `Editor.h(tag, props, ...children)` (`editor/controls.js:5`), `seekers.js` with a local copy of it,
  `words.js` with `createElement`, and `views/map.js` and `workshop/board.js` with SVG built by
  `createElementNS` and `innerHTML`. That function creates live page nodes, attaches
  `on…` handlers as closures, and sets properties. Code keeps references to nodes it built (for example
  `problem.textContent = …` in `Controls.raw`, `chipsNow.replaceWith(…)` in `Controls.condition`).
- **Redraw today**: edits change the document object in place and call `Editor.changed()`. That refreshes the
  side list and the problems list after 300 ms, but not the field being typed in. A whole view is redrawn only on
  open, tab change or `ctx.redraw()` (`editor/app.js` `draw`), which replaces the form's children and keeps the
  scroll position. Pop-ups redraw their level with `api.redraw()` (`editor/popups.js`).
- **Registries that return nodes**: `Editor.views.register({ render(doc, ctx) → Node })`, quick-flow steps,
  `Editor.popup.open({ render(draft, api) → Node })`, Workshop pins. Their contracts are in
  `specs/001-editor-multi-view/contracts/`, `specs/003-condition-builder/` and
  `specs/004-workshop-mode/contracts/`.
- **Player elements** (`engine/ui.js`): `elements/<name>.html` is fetched, and its `<style>`, `<template>` and
  `<script>` are cut out as text. The template runs as a tagged template (`html\`…\``) that escapes every value
  (`Engine.escape`, `engine/markup.js`). Styles are scoped by nesting them under `[data-element="name"]`;
  `<style global>` is not scoped. Events are delegated: `events: { "click .sel": handler }`. Redraw replaces the
  host's `innerHTML` when the markup text changed, then refocuses `[data-focus]` if focus fell to the body.
- **Tests** look at the light DOM of the real editor in a frame (`tests/frame.js`), by id, class, `data-trail` and
  `data-id`. Layout and touch-target checks measure boxes (`tests/layout.test.js`, `tests/workshop-ui.test.js`).
  The checker is already protected by a recorded baseline (`tests/baseline/check.json`).

## R1. Shared pieces and the editor's own redraw

- **Decision**: Move the parts that do not depend on who draws into a new `engine/template.js`, used by the
  player and the editor:
  - `Engine.html` (the escaping tagged template) and `Engine.raw`;
  - `Engine.template.read(source, file)`: cuts out the blocks and returns `{ style, global, template, script }`,
    with the same error messages and source lines as today;
  - `Engine.template.fetch(path)`: reads a file and gives a plain-words error naming it.

  `engine/ui.js` keeps its own `refresh` and `UI.render` and calls these. `globalThis.html` and `UI.raw` stay as
  aliases, so player element files do not change. The editor gets `editor/elements.js` (`Editor.ui`), built on
  the same pieces, with its own redraw (R2).
- **Rationale**: this is the clarified answer (Option C). The player keeps its simple whole-host redraw. The
  editor's need to keep focus and typed text does not leak into the player.
- **Alternatives considered**: extend `engine/ui.js` for both (it would bring patching, props and nesting into
  the player); a separate editor copy of the reader (duplicates escaping and block parsing, against Principle III).

## R2. Redrawing without losing focus or typed text (FR-011)

- **Decision**: Redraw by **patching in place**. Run the template again, parse the result into a detached
  fragment (`<template>.content`), then walk old and new nodes together:
  - **Same node**: same tag, and the same `data-key` (or `id`) when one is given. It is kept, and its attributes
    and text are brought up to date.
  - **Kept as is**: the value, the selection and the open state of the focused `input`, `textarea` or `select`,
    and of any `<details>` the author opened.
  - **Different or missing nodes**: replaced or removed.
  - **Nested elements**: patched by their own instance (R4), not by their parent.

  Lists that can change order (board cards, list rows, steps) give each item a `data-key`.
- **Rationale**: the node being typed in is never replaced, so nothing depends on saving and restoring focus,
  selection, scroll or text being composed with an input method. The walk is about 100 lines with no
  dependency. Today's editor never redraws the field under the cursor. Patching keeps that guarantee and also
  allows whole-element redraws.
- **Alternatives considered**:
  - Replacing `innerHTML` and restoring focus afterwards, as the player does. It loses the selection,
    composition with an input method and scroll inside textareas, and breaks pickers that are open.
  - A reactive library. That is a dependency, against Principle I.
  - Redrawing only named parts by hand. It brings back node references in JavaScript, which is the pattern
    Principle VI removes.

## R3. Events and identity without closures in markup

- **Decision**: As in the player, the element's script declares
  `events: { "input .max": (event, target, el) => … }`. Handlers are delegated on the element's root. They get
  `el` (props, state, redraw, emit) and find *which* item through `data-*` attributes on the target or its
  ancestors (`data-trail`, `data-key`, `data-step`, `data-index`). Behaviour that is not a simple event (drag
  and drop, long press, pointer capture, timers, observers) goes in `mounted(el)`, with cleanup returned or done
  in `removed(el)`.
- **Rationale**: same shape as player elements (one way to write an element), and markup stays plain HTML.
  `data-trail` is already how the editor reveals a spot (`app.js` `reveal`) and what tests query, so identity
  attributes mostly exist.
- **Alternatives considered**: a `${on(fn)}` helper that registers closures from the template. It is closer to
  today's code, but puts behaviour into the markup and makes templates harder to read.

## R4. Elements inside elements, and props

- **Decision**: `Editor.ui.mount(name, props) → Node` creates an instance and returns its root node. Templates
  include a shared part with `${part("picker", { … })}`. That writes a placeholder, which is replaced by the
  child instance's root after parsing. On a redraw, the child with the same name and key in the same place is
  kept and given its new props (`instance.update(props)`). The template of each element MUST have exactly one
  root element, which carries `data-ed="name"`, so no wrapper node is added and the page's structure (and CSS
  such as `.form > .row`) stays as it is.
- **Rationale**: `mount` returning a Node lets moved and unmoved code live together (FR-019). Any `h(...)`
  subtree can be swapped for `mount(...)` without touching its caller, and the registries keep returning nodes.
- **Alternatives considered**: the player's `<div data-element>` nesting. It has no props, and the editor's
  parts are always parametrised (a trail, a value, a kind).

## R5. Registries stay; small visual .js files go

- **Decision**: The contracts of `Editor.views.register`, quick-flow steps, `Editor.popup.open` and Workshop pins
  keep their shape (`render` returns a Node). When an area moves:
  - its `render` becomes `(…) => Editor.ui.mount("…", { … })`;
  - when a .js file was only visual (for example `editor/views/card.js`), its registration moves into the
    element's own `<script>`, and the .js file is removed.

  Logic files (`refs`, `history`, `drafts`, `summary`, `schema`, `condition`, `calculation`, `lines` (the
  reading part), `words` (the sentence parts), `facts`, `health`, `quests`, `badges`, `layout`, `profile`,
  `tools`, `write`, `zip`) stay .js (FR-004).
- **Rationale**: the earlier specs' contracts and their tests stay valid. A new view, step or pin then takes one
  .html file plus one list entry (FR-009).
- **Alternatives considered**: replacing `render` with `element: "name"` in every registry. It is cleaner in the
  end, but changes four contracts at once for no visible gain. It can come later.

## R6. Where the element list lives and when the editor starts

- **Decision**: The one list is in `editor/index.html`, like the player's:
  `Editor.ui.load([...names])`, which reads `editor/elements/<name>.html` and registers each element in order.
  `Editor.ready` is the promise of that load. The editor starts (`Editor.load`, first draw) only after it.
  `tests/frame.js` awaits `win.Editor.ready` before loading the fixture. A name may include a subfolder
  (`"workshop/pins/leads-to"`).
- **Opened from disk**: on `file:` the editor shows "This page needs a local server: close it and run start.bat."
  in the page, as the player does (`index.html:31`). A missing or broken file is registered as an element that
  shows "The editor part "name" could not be loaded: …", and is logged with its path (FR-012). The rest keeps
  working.
- **Rationale**: same pattern as the player, so there is one documented way. An editor that starts before its
  elements are loaded would draw nothing.

- **Amended during implementation (2026-12-28)**: the list itself is in `editor/element-list.js`
  (`Editor.ELEMENTS`), loaded by both `editor/index.html` and `tests/index.html`. The test page loads the editor's
  scripts directly, so a list written in `editor/index.html` would have to be repeated there. `Editor.ui.load`
  takes the folder as a second argument (`"../editor/elements/"` from the test page).

## R7. Styles

- **Decision**:
  - `editor/editor.css` stays as the one shared stylesheet: colours, spacing and type tokens, buttons, inputs,
    rows, the shell grid, and the phone/desktop breakpoints that the shell uses.
  - A rule used by only one element moves into that element's `<style>`, scoped under `[data-ed="name"]`, with
    `&` meaning its root.
  - `editor/workshop/workshop.css` keeps only the board look shared by several Workshop elements (corkboard,
    card paper, string), and is folded into `editor.css` if fewer than about 30 lines remain.
  - Each element's style is added once, at load, in list order, so the cascade order stays as today.
- **Rationale**: FR-006. Light DOM and scoping by attribute, like the player, so tests and the shared look still
  reach every node.
- **Alternatives considered**: shadow DOM. It would hide nodes from tests, break shared styles and change
  accessibility behaviour.

## R8. Proving each screen is unchanged (FR-024)

- **Decision**: Add `tests/screens.js`, a recorder that walks the editor document at a given moment. For each
  visible node that has a role it records:
  - the role (from the tag or `role`) and the accessible name (`aria-label`, `aria-labelledby`, `<label>`, or
    text);
  - the states (`disabled`, `aria-expanded`, `aria-selected`, `aria-pressed`, `checked`, `aria-current`,
    `open`) and the value;
  - its order among tabbable nodes.

  The visible text is recorded as one normalised sequence. `tests/screens.test.js` runs a fixed list of
  **scenarios**: each opens the editor at a width (360 × 640 or 1280 × 800), takes steps (open a document, choose
  a tab, open a flow step or pop-up, switch to Workshop, open a card…) and compares the snapshot with
  `tests/baseline/screens.json`. Opening `tests/index.html?record=screens` writes the current snapshots as JSON
  for the maintainer to save. Each area's scenarios are recorded with the current editor **before** that area
  moves.
- **Rationale**: the same method as `tests/baseline/check.json`, with no install, and it covers SC-003 and
  User Story 1 automatically. Layout (boxes, no horizontal scroll, 44 px targets) is already measured by the
  existing layout tests and the manual look.
- **Alternatives considered**: pixel screenshots (they need a browser-automation install, which the constitution
  doesn't allow); comparing raw HTML (it fails on every harmless change in how markup is written, and FR-024
  only allows differences in how markup is built).

## R9. Keeping the rule after the move (FR-022)

- **Decision**: `tests/rule.test.js` reads every editor script listed in `editor/index.html` and every element's
  `<script>`, and fails on piece-by-piece markup:
  - `Editor.h(`, `Controls.h(`, a local `h(` helper, `Editor.fill(`;
  - `createElement(`, `createElementNS(`, `.innerHTML =` (on any node, SVG included), `insertAdjacentHTML`,
    `outerHTML =`;
  - markup string literals (`"<div`, `` `<li ``) in .js files.

  Its allowlist has one entry: `editor/elements.js` (the renderer). The hidden file inputs are already
  markup in `editor/index.html`, and nothing else builds nodes in code.

  During the move it also lists the files **not yet moved**. That list may only shrink, and must be empty when
  the feature is done.
- **Rationale**: one test enforces Principle VI and shows how far the move has got.

## R10. Order of the areas

- **Decision**: Foundations first, then areas from the most shared to the most specific, so that what is used
  everywhere is moved before what uses it:
  0. **Foundations**: `engine/template.js`, `editor/elements.js`, `Editor.ready`, the recorder and the rule
     test, with all scenario baselines recorded from the current editor.
  1. **Shared parts**: controls (row, input, area, select, raw value, names, chips, chooser), fields, result
     lines, the sentence of words, seekers.
  2. **Shell**: document list with drafts, tabs, path and toolbar states, problems panel, test panel (the static
     shell is already in `editor/index.html`).
  3. **Views**: text, list, header, actions, map, card.
  4. **Pop-ups and builders**: the pop-up stack, condition, calculation, steps.
  5. **Quick flows**: the flow frame and each kind's steps.
  6. **Workshop**: shell and side sheet, board, card, pins, picker, quest notes and coach, celebrations.
  7. **Clean-up**: remove `Editor.h` and `Editor.fill`, empty the not-yet-moved list, slim the stylesheets,
     update GUIDE.md.
- **Rationale**: User Story 4. Each area is a complete, shippable change with its own baselines.
