# Data Model: Editor Multi-View

**Feature**: [spec.md](spec.md) | **Research**: [research.md](research.md)

Nothing here is stored on its own. The game's files are the only persistent state
(Principle V). Everything below is either:

- the in-memory form of a file (Document), or
- derived from documents and rebuilt after every change (index, entities, map), or
- session-only interface state (view memory).

## Document (existing, unchanged shape)

The editor's in-memory form of one file, produced by `Editor.readDocument`.

| Field | Meaning |
|---|---|
| `meta` | Parsed header, edited in place by every view |
| `original` | Deep copy of `meta` at load; the header is rewritten only when `meta` differs |
| `head` | Header text exactly as read, written back when unchanged |
| `body` | Prose |
| `gap`, `crlf` | Formatting kept on save |
| `error` | Reason the header cannot be read, or empty |
| `asList` | Whether the document is edited as a list of lines |

**Rules**:
- While `error` is set, only the Text view is available (FR-003).
- Saving writes `head` unchanged unless `meta` differs from `original` (FR-032).
- New field: `commentWarned` (boolean, session only). Set once the comment-loss warning has
  been shown for this document (research R10).

## Attribute schema

**Engine part** (`engine/schema.js`), per document type (`game`, `location`, `scene`, `item`,
`stat`, `lore`, empty) plus keys common to all:

| Field | Meaning |
|---|---|
| `key` | Attribute name, in canonical spelling |
| `role` | One of `condition`, `effects`, `names`, `number`, `choice`, `text`, `raw` |
| `link` | For `names`: the kind of map link (`both`, `oneway`, `entrance`, `start`, `choices`) or none |
| `options` | For `choice`: the allowed values |
| `default` | Value or rule the engine uses when absent (research R7) |

**Editor part** (`editor/schema.js`), adding presentation per type:

| Field | Meaning |
|---|---|
| `group` | `fixed` or `optional` |
| `label`, `hint` | Words shown to the author |

**Rules**:
- Every key in the editor part must exist in the engine part. A test enforces it.
- Keys found in a document but absent from both parts form the author's own group (FR-008).

## Reference

One place where a document uses a named thing. Produced by the reference index from
`Engine.walk`.

| Field | Meaning |
|---|---|
| `kind` | Entity kind: `flag`, `stat`, `item`, `lore`, `place`, `unlock`, `bag` |
| `name` | Normalised name (`Engine.norm`). For documents, the resolved document key |
| `use` | Kind of use, from the table below |
| `at` | Location (below) |
| `dynamic` | True when the name contains `{{ }}` and is only decided during play (FR-024) |
| `expression` | Original text, for dynamic names and conditions |

**Uses by kind**:

| Kind | Uses |
|---|---|
| flag | `sets` (flag:), `clears` (unflag:), `checks` (flag() in a condition or in prose) |
| stat | `adds` (stats:), `sets` (set:), `checks` (condition or prose), `passive` (an item's passive), `defines` (the stat document) |
| item | `gives`, `takes`, `checks` (has(), count()), `defines` |
| lore | `teaches` (learn:), `checks` (knows()), `links` ([[ ]]), `defines` |
| place | `leads` (adjacent, exits, entrance, go, connect, start), `opens`, `closes`, `checks` (visited(), at()), `defines` |
| unlock | `unlocks` (unlock:), `checks` (unlocked(), or a condition in available) |
| bag | `draws` (commands), `defines` (the folder or list file) |

**Location** (`at`):

| Field | Meaning |
|---|---|
| `path` | Document file path |
| `trail` | Path inside the header, e.g. `["actions", 2, "do", 0, "then", 1, "flag"]`, or `["body"]` for prose |
| `view` | The view that edits this location: `header`, `actions` or `text` (for prose, the Header view's prose box) |
| `label` | The action's label when the trail is inside an action, for display |

## Entity

One distinct flag, stat, item, lore entry, place or scene, unlock or bag, as listed by a seeker.

| Field | Meaning |
|---|---|
| `kind`, `name` | As in Reference |
| `display` | Name to show: the document's name, or the most-used spelling for flags and unlocks |
| `doc` | Document key, for kinds backed by a document |
| `description` | Prose of the document (a stat's "info"), first paragraph shown |
| `facts` | Kind-specific facts, e.g. a stat's start, min, max, display, and whether it joins the run |
| `uses` | References grouped by `use` |
| `warnings` | Derived warnings, below |

**Warnings** (FR-020, FR-022, edge cases):

| Kind | Warning when |
|---|---|
| flag | Checked but never set; set but never checked |
| stat | No step, so it is not in the run |
| item | Never given |
| lore | Never taught and never linked |
| place | Unreachable from the start; no way onward |
| any document | The same name exists in two folders |

## Reference index

`Editor.refs`, rebuilt from all documents on every debounced change (research R2).

| Field | Meaning |
|---|---|
| `entities` | Map from kind to (name → Entity) |
| `byDoc` | Map from path to the References made by that document |
| `graph` | Map graph (below) |
| `built` | Library hash it was built from, so stale reads can be detected |

**Rule**: the index is derived and disposable. It is never saved.

## Map graph

| Element | Fields |
|---|---|
| **Node** | `id` (document key, or `bag:<key>[#tags]`); `kind` (`location`, `scene`, `section`, `game`, `page`, `bag`); `display`; `reachable`; `deadEnd`; for bags, `members` |
| **Link** | `from`, `to` (node ids); `kind` (`both`, `oneway`, `entrance`, `goes`, `joined`); `label` (source action or reaction); `condition` (target's access or hidden, or the action's if, as text plus plain words); `possible` (true for links through an expanded bag); `at` (Location of the attribute or step that creates it) |

**Derivation rules**:
- `adjacent` gives a `both` link, `exits` gives `oneway`, `entrance` gives `entrance`.
- `go` in any effect list gives `goes`, labelled with the enclosing action's label or the
  reaction's key, e.g. "Each time the player enters".
- `connect: [a, b]` gives a `joined` link both ways, marked conditional.
- A value that is a bag command gives a link to a bag node. Expanding it adds `possible` links to
  each member that passes the tag filter.
- `reachable`: breadth-first search from `game.md`'s `start`, over every link including bag
  members.
- `deadEnd`: a location with no outgoing link of any kind, not counting `end:` effects. A
  location with an `end:` effect is a valid terminus.

## Map walk (session interface state)

| Field | Meaning |
|---|---|
| `centre` | Node id |
| `trail` | Visited node ids, most recent last. Revisiting a node truncates the trail back to it, so cycles never grow it |
| `expanded` | Set of bag node ids shown expanded |

## View state (session interface state)

| Field | Meaning |
|---|---|
| `lastViewByType` | Map from document type to view id (FR-004), kept in memory only |
| `current` | Path and view id of what is shown |
| `focus` | Optional Location to scroll to and highlight after navigation (FR-018, FR-034) |

**Transitions**:
- Opening a document opens it in `lastViewByType[type]` if that view applies, else the first
  view that applies.
- A header that becomes unreadable forces the Text view.
- When the header becomes readable again, the previous view is offered back.
