# Contract: Editor elements

`Editor.ui` (`editor/elements.js`) loads the editor's element files from `editor/elements/`, and mounts, redraws
and removes them. It is the only editor code allowed to create markup (R9). It is built on the shared pieces in
[template.md](template.md).

## Loading

```
Editor.ui.load(names) → Promise          // reads editor/elements/<name>.html for each name, in order
Editor.ready                              // the promise of the one load in editor/index.html
```

- Styles are added once, in the order of `names`.
- A file that cannot be fetched or read is registered as **broken**: wherever it is mounted, its root is a
  `<p class="bad" data-ed="name">The editor part "name" could not be loaded: <reason></p>`. The error is logged
  with the file's path. Loading the others continues (FR-012).
- On `file:` the editor does not call `load`. It shows "This page needs a local server: close it and run
  start.bat." in the page.

## Element file

```html
<!-- CARD: the summary of a document, first thing shown when it is opened. Each part is a button that opens
     the step that edits it. -->
<style>
  & { display: grid; gap: .6rem; }
  .card-title { font-size: 1.3rem; }
</style>

<template>
  <div class="card-view page">
    <button type="button" class="card-title" data-trail='["name"]' ?disabled=${!titleStep}
      aria-label="Name: ${title}. Change it">${icon} ${title}</button>
    ${parts.map((p) => html`<button type="button" class="part" data-key="${p.step}" data-step="${p.step}">${p.text}</button>`)}
    ${part("also-list", { path, items: also })}
  </div>
</template>

<script>
  element({
    data({ doc, ctx }) { /* what the template shows, from editor logic (Editor.summary, Editor.flows) */ },
    events: {
      "click .part": (event, target, el) => el.props.ctx.editStep(target.dataset.step),
    },
  });
  Editor.views.register({ id: "card", label: "Card", order: 0, applies: () => true,
    render: (doc, ctx) => Editor.ui.mount("views/card", { doc, ctx }) });
</script>
```

The example shows the shape only; the real card's content is decided by its baseline.

### Template scope

| Name | What it is |
|---|---|
| everything `data()` returns | The element's data. |
| `props` | What the caller passed. |
| `state` | The instance's own memory. |
| `html\`…\`` | Nested escaped markup (for loops and choices, FR-003). |
| `part(name, props, key?)` | Includes another element here (FR-007). |
| `Engine.raw(text)` | Trusted markup only (the output of `Engine.markup`). |

### Attributes

- `?name=${bool}`: a boolean attribute (`disabled`, `hidden`, `checked`, `open`, `selected`), present only when
  true.
- `.value=${v}`: sets the live property after patching (inputs, selects, textareas), except on the focused
  control (patch rule 3).
- Every other attribute is plain text, escaped.

### `element({ … })`

| Key | Signature | Notes |
|---|---|---|
| `data` | `(props, el) → object \| false` | `false` draws an empty, hidden root. Must not change documents. |
| `events` | `{ "type selector": (event, target, el) => … }` | Delegated on the root. `target` is `event.target.closest(selector)` inside this root, not inside a child instance. |
| `mounted` | `(el) → cleanup?` | Runs once after the root is in the page. |
| `removed` | `(el) → void` | Runs when the root leaves the page. The cleanup from `mounted` runs first. |

## Instances

```
Editor.ui.mount(name, props, { key }?) → Node   // the instance's root, ready to insert
Editor.ui.instance(node) → el | null            // the instance whose root is node, or that contains it
el.props, el.state, el.root
el.redraw()                                      // run the template again, patch in place
el.update(props)                                 // new props, then redraw
el.emit(type, detail)                            // a bubbling CustomEvent from el.root
```

`mount` returns a Node, so it can replace any `Editor.h(...)` subtree in code not yet moved (FR-019). Registries
(`views`, quick-flow steps, `Editor.popup.open`, Workshop pins) keep their `render → Node` contracts.

## Guarantees (tested)

1. **Escaping** (FR-010): for any author text placed through `${…}`, including `<`, `>`, `&`, `"`, `'` and `${x}`,
   the page shows exactly that text. No element, attribute or script appears from it.
2. **Focus and typing** (FR-011): redrawing any element, its parent, or the whole view while a field inside has
   focus keeps the same node focused, with the same value, selection and scroll. An open `<select>`, an open
   `<details>` and an open pop-up stay open.
3. **Identity**: nodes with the same `data-key` stay the same node across redraws, even when reordered.
4. **No wrapper**: an element adds no node other than its template's root. The page's structure under `#form`,
   the pop-up dialog and the board matches what the selectors in `editor.css` and the tests expect.
5. **Isolation of failure**: a broken element shows its message in place. Every other element works, and
   `page.errors` holds only the logged load error.
6. **Cleanup**: after an instance is removed, none of its listeners, timers or observers remain.
7. **Speed**: redrawing a view of a 200-document game, or the full board, takes no more than 10% longer than
   today's equivalent (SC-006). Measured in `tests/views.test.js` and `tests/workshop-ui.test.js` timing
   checks.
