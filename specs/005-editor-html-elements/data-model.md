# Data Model: Editor Visual Elements in HTML

This feature adds no game data and changes no file format. What follows is the structure of the editor's own
parts. Decisions are in [research.md](research.md).

## Editor element file

One file, `editor/elements/<name>.html`. `<name>` may contain subfolders (`workshop/pins/leads-to`).

| Part | Required | Content |
|---|---|---|
| Header comment | yes | What the author sees and does here (FR-005). |
| `<style>` | no | Rules for this element only, scoped under `[data-ed="name"]`. `&` is the root. `<style global>` is not scoped and is allowed only for rules that must reach outside the root (for example a body class while a pop-up is open). |
| `<template>` | yes | Markup with `${…}`. Exactly **one root element**. Sees what `data()` returns, plus `part`, `props`, `state`. |
| `<script>` | no | One call `element({ … })` (see [contracts/editor-elements.md](contracts/editor-elements.md)). It may also register the element in an editor registry (views, flow steps, pins). |

**Rules**
- A block's opening and closing tags start a line (same as the player).
- Values in `${…}` are escaped. Markup can only come from nested `html\`…\``, from `part(…)`, or from
  `Engine.raw(…)` for trusted, already-safe markup (Markdown output from `Engine.markup`).
- A file whose blocks cannot be read, or whose template has more than one root, is reported as broken (FR-012).

## Element (registered)

What `Editor.ui.load` keeps for each name.

| Field | Meaning |
|---|---|
| `name` | The path under `editor/elements/` without `.html`. Unique. |
| `style` | Scoped CSS text, added once to the page at load, in list order. |
| `template(scope)` | Returns escaped markup. |
| `data(props, el)` | Returns what the template sees, or `false` to draw nothing (root kept, `hidden`). |
| `events` | `{ "type selector": handler(event, target, el) }`. |
| `mounted(el)` / `removed(el)` | Behaviour that is not a simple event: drag, pointer, timers, observers. |
| `broken` | When the file could not be loaded or read: the plain-words message shown in its place. |

## Element instance

One use of an element on the page.

| Field | Meaning |
|---|---|
| `root` | The template's root node. It carries `data-ed="name"` and, when given, `data-key`. |
| `props` | What the caller passed to `mount` or `part`. Replaced by `update(props)`. |
| `state` | The instance's own memory between redraws (open sections, a value being chosen). Never game data (Principle V). |
| `children` | Instances of `part(…)` inside it, by name and key. |
| `redraw()` | Runs the template again and patches the root in place. |
| `update(props)` | New props, then `redraw()`. |
| `emit(type, detail)` | Sends an event up from the root, for a parent element or caller. |

**Lifecycle**: `mount` → `data` → template → parse → root inserted by the caller → `mounted`. Then
`redraw`/`update` any number of times, each time patching in place. When its root leaves the page (the parent
patches it away, or the caller replaces it), `removed` runs.

**Patch rules** (FR-011):
1. Old and new child nodes are paired by `data-key`, else `id`, else position with the same tag.
2. A paired node keeps its identity. Its attributes are set or removed to match. Text nodes are updated.
3. On the focused `input`, `textarea` or `select`, and on a `<details>` whose `open` was changed by the author,
   the live value or state wins over the template.
4. A node holding another instance's root is not patched by the parent. The child gets `update(props)`.
5. Unpaired old nodes are removed (running `removed` for instances inside). Unpaired new nodes are inserted.

## Element list

The single array given to `Editor.ui.load([...])` in `editor/index.html`, in style-cascade order. Adding an
element means adding its file and one entry here (FR-009). `Editor.ready` resolves when all have loaded or been
marked broken.

## Screen snapshot (tests)

What [tests/screens.js](contracts/screen-baseline.md) records for one scenario at one moment.

| Field | Meaning |
|---|---|
| `scenario` | Id, such as `advanced/phone/card-of-stat-health`. |
| `width × height` | 360 × 640 or 1280 × 800. |
| `text` | The visible text in document order, whitespace normalised. |
| `controls` | For each visible node with a role: `role`, `name`, `states`, `value`. |
| `focusOrder` | The `name`s of tabbable nodes in Tab order. |

Baselines are kept in `tests/baseline/screens.json`, keyed by scenario. They are recorded from the editor before
an area moves. They may change only as FR-024 allows, with the reason in the commit.

## Not-yet-moved list (tests)

In `tests/rule.test.js`: the editor .js files still allowed to build markup piece by piece. It may only shrink,
and is empty when the feature is complete (FR-020).
