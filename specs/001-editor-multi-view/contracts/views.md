# Contract: Document views

**Files**:
- `editor/views/text.js`, `header.js`, `actions.js`, `map.js`, `list.js`
  - *Since spec 005*: each view is drawn by an element in `editor/elements/views/`, and `render` returns
    `Editor.ui.mount("views/<id>", { doc, ctx })`. Text, List and Summary register from their element files;
    `header.js`, `actions.js` and `map.js` keep what the views know, without markup. This contract is unchanged.
- the registry in `editor/views.js`
- the tab bar in `editor/app.js`

## Registration

Each view file calls `Editor.views.register` once:

```text
Editor.views.register({
  id:      "text" | "header" | "actions" | "map" | "list",
  label:   "Text",                         words shown on the tab
  order:   number,                         position in the tab bar
  applies: (doc, ctx) -> boolean,
  render:  (doc, ctx) -> HTMLElement,      a fresh element; the host replaces its content
})
```

**`ctx`**:

| Field | Meaning |
|---|---|
| `path` | File path of the document |
| `type` | Document type: `game`, `location`, `scene`, `item`, `stat`, `lore`, empty, or `list` |
| `isGame` | Whether this is `game.md` |
| `refs` | The current reference index (`Editor.refs`) |
| `focus` | A Location to scroll to and highlight once, or null |
| `changed()` | Call after every edit (debounced re-index and problem check) |
| `redraw()` | Call when controls appear or disappear |
| `open(path, view?, focus?)` | Navigate to another document |
| `seek(kind, options)` | Open a seeker; see [seekers.md](seekers.md) |

## Which views apply (FR-001)

| View | Applies when |
|---|---|
| `text` | Always |
| `list` | The document is a list (`Editor.asList(doc)`) and is not game.md |
| `header` | `!doc.error` and not a list |
| `actions` | `!doc.error`, not a list, and the type allows actions (game, location, scene) or the document has any `on-*` key or one is offered for its type |
| `map` | `!doc.error` and either the type is location, scene or game, the document has an `entrance`, or the index holds any map link from or to it |

## Rules every view follows

1. **Edit in place.** Edit `doc.meta` and `doc.body` in place, then call `ctx.changed()`.
   Never keep a private copy of document data.
2. **Show a fallback, never drop.** A value the view cannot show with a control is shown with
   the raw text control (`Controls.raw`) and is never dropped.
3. **Use seekers for names.** Any field that names a flag, stat, item, lore entry, place or
   unlock offers its seeker. Typing stays possible.
4. **Honour focus.** When `ctx.focus` is set, scroll the matching control into view and
   highlight it briefly.
5. **Be keyboard-usable.** Every control is reachable by keyboard and has an accessible name.

## Tab bar (in `app.js`)

- Shows the views that apply, sorted by `order`, as a `role="tablist"`. Left and right arrow
  keys move between tabs.
- Remembers the chosen view per document type for the session.
- When `doc.error` becomes set, switches to Text and disables the other tabs. Their tooltip
  gives the reason.
- Replaces the current "Show file text" button.
