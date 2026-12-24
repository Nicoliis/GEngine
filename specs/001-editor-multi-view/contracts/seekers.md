# Contract: Seekers and the reference index

**Files**: `editor/refs.js` (index), `editor/words.js` (plain words), `editor/seekers.js` (dialog).

## `Editor.refs` (rebuilt on every debounced change)

```text
Editor.refs.entities(kind)       -> [Entity]   sorted by display name
Editor.refs.entity(kind, name)   -> Entity | null   (name compared with Engine.norm)
Editor.refs.usesIn(path)         -> [Reference]     made by one document
Editor.refs.graph                -> { nodes: Map, links: [Link], around(id, expanded) -> { nodes, links } }
```

- **Kinds**: `flag`, `stat`, `item`, `lore`, `place`, `unlock`, `bag`.
- **Shapes**: as in [data-model.md](../data-model.md).
- **Never stale**: reads return the index built from the current documents.

## `Editor.words`

```text
Editor.words.condition(text)       -> string   plain words, or the text itself if unreadable
Editor.words.effect(verb, value)   -> string   e.g. "Take away 1d4 from Food"
```

## `Editor.seek(kind, options) -> Promise<result | null>`

| Option | Meaning |
|---|---|
| `current` | The name currently in the field, pre-highlighted |
| `pick` | Default `true`. With `false`, the dialog is a survey: there is no confirm button and the promise resolves `null` |
| `mode` | Stat-seeker only: `"add"` or `"set"` |
| `amount` | Stat-seeker only: the starting amount |

**Results**:
- Most kinds: `{ name }`, where `name` is the text to write. For documents it is the shortest
  name that refers only to that document.
- Stat-seeker: `{ name, mode: "add" | "set", amount }`. `amount` is a number or text that
  `Engine.parseExpression` reads.
- Flag-seeker: may return a new name typed by the author.

## Behaviour

- **Highlighting** (mouse hover, arrow keys, or typing) shows the entity's description, facts,
  warnings and uses grouped by kind. It does not change the field being edited (FR-017).
- **Following a use** resolves `null` and navigates with `Editor.reveal(at)`, which opens the
  use's document in its view and focuses its control (FR-018).
- **Keys**: Enter confirms, Escape cancels. Focus returns to the control that opened the
  seeker.
- **Decided during play**: dynamic names (`dynamic: true`) are listed under that heading. They
  can be followed but not confirmed.
- **Entry points**: a toolbar menu opens any seeker in survey mode (FR-023).
- **Writing a stat result back**: the caller writes it as described in
  [research.md](../research.md) R8. A `stats` step receives add choices and a `set` step
  receives set choices; a single-entry step changes verb in place, otherwise the entry moves to
  an adjacent step of the other verb.
