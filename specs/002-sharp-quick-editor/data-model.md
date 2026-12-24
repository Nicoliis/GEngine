# Data Model: Sharp & Quick Editor

**Feature**: [spec.md](spec.md) | **Research**: [research.md](research.md)

The game's files stay the only state that is saved to the game folder. This feature adds:

- definitions in code (flows, steps, words);
- in-memory state (runner, queue, history);
- one browser-stored list (drafts), which is the one recorded deviation from Principle V (see plan.md).

The Document is feature 001's, unchanged: `{ meta, original, head, body, gap, crlf, error, asList, commentWarned }`.

## Flow

| Field | Meaning |
|---|---|
| `type` | `item`, `location`, `scene`, `stat`, `lore`, `page`, `list`, `game` or `action` |
| `steps` | Ordered list of Step |
| `title(doc)` | The words for the flow's subject in banners ("the stat Sanity") |

## Step

| Field | Meaning |
|---|---|
| `id` | Unique within its flow (`kind`, `on-use`, `connections`…) |
| `ask` | The question, in plain words ("What happens when it is used?") |
| `kind` | The control: `choose`, `name`, `prose`, `number-pair`, `lines`, `pick-many`, `folder-or-pick` |
| `optional` | Shows Skip when true; skipping writes nothing (FR-003) |
| `when(doc, ctx)` | Whether the step appears (for example `on-use` only for consumables or tools) |
| `options(doc, ctx)` | Answer options; 12 or fewer are shown as buttons, more as a filtered list with the most recent first (FR-002) |
| `read(doc)` | The current answer, from the document |
| `write(doc, answer, ctx)` | Puts the answer into the document. Changes only its own keys, and only when the answer differs from `read(doc)` |
| `part(doc)` | Its summary part `{ text, trail }`, or nothing when empty |
| `check(answer, doc)` | An optional plain-words problem that blocks Next (for example "The maximum is below the start") |

**Rules**:
- Every key a flow's steps write is listed in `Engine.schema` for that type.
- No step writes a key another step of the same flow writes.

## Line

| Field | Meaning |
|---|---|
| `word` | One of: add, take away, set, give, take, teach, remember, forget, go, say, end (effects); needs (conditions) |
| `parts` | Exactly the parts that word needs, in Story 5's table: `stat`, `amount`, `item`, `lore`, `flag`, `place`, `text`, `title`, `compare` (at least / at most), `value` |
| `locked` | True for effects or conditions that cannot be expressed as a line; kept untouched and shown as "Opens in Actions" |
| `source` | The position of the effect or condition it came from, so writing back keeps order and leaves locked entries in place |

**Validation**:
- No part may be empty when Next is pressed (FR-019).
- `amount` and `value` are whole numbers or dice (`1d4`, `-1d4`), checked with `Engine.parseExpression`.

## Summary part

| Field | Meaning |
|---|---|
| `text` | Plain words ("consumable", "+5 Food", "connects to Market, Road") |
| `step` | The step id that edits it, or nothing for an "Also:" line |
| `trail` | Where in the document it lives, for opening the detailed view (001's Location) |

## Draft (browser-stored)

Stored in `localStorage["editor-drafts:" + norm(game title)]` as a JSON array.

| Field | Meaning |
|---|---|
| `id` | Unique id |
| `type` | The flow type |
| `step` | The step id to resume at |
| `meta`, `body` | The document so far |
| `queue` | The queued flows that were waiting behind it |
| `created` | Time, for ordering in the list |

**Lifecycle**: created when a flow is left unfinished → resumed (it becomes the runner's document again) → finished, at which point it joins `state.docs` and the draft is removed, or discarded after confirmation. A draft never appears in `files()`, saves, ZIPs, the problems list, `Editor.refs` or play test.

## Flow runner (in memory)

| Field | Meaning |
|---|---|
| `flow`, `doc`, `index` | What is being built, and the step on screen |
| `mode` | `create`, a full flow, or `edit-step`, a single step from a card |
| `queue` | `[{ type, name, context }]`, deduplicated by type and `norm(name)` |
| `origin` | Where to return after Done: the finished document's card, or the card the step was opened from |

**Transitions**:
- Next and Back move `index`; steps whose `when` is false are skipped.
- Done on the last step: finish → record a history change → next queued flow, or `origin`.
- Leaving: the current flow and every queued entry become drafts.

## Change (history entry, in memory)

| Field | Meaning |
|---|---|
| `label` | Plain words ("Bread, +4 Food", "Created the item Bread", "Renamed Old mill → Mill") |
| `before`, `after` | `Map<path, Document clone or null>` (null means absent) |

**History**: `{ done: [Change], undone: [Change] }`.
- Undo moves from `done` to `undone`; Redo moves back.
- A new change empties `undone`.
- The history is cleared when another game is opened, and is not cleared by saving.
- Edits are committed 600 ms after the last change to a document, so typing becomes one entry.
