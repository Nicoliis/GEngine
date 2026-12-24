# Data Model: Condition Builder

**Feature**: [spec.md](spec.md) | **Research**: [research.md](research.md)

Everything here is derived from the text in the files and written back to it. Nothing new is stored, except the pop-up drafts held in memory while a pop-up is open.

## Condition tree

**Group** `{ t: "group", join, not, items }`

| Field | Meaning |
|---|---|
| `join` | One of `and`, `or`, `xor`, `nand`, `nor`, the same for every connection in the group. `nand` and `nor` groups have exactly 2 items |
| `not` | Reversed: written as `not ( … )` |
| `items` | Checks and groups, in order |

**Settings shown for a group**:

| Setting | join | not |
|---|---|---|
| all of these | and | false |
| any of these | or | false |
| none of these | or | true |
| not all of these | and | true |

Other joins show as their word (xor: "exactly one of"; nand: "not both"; nor: "neither").

**Check** `{ t: "check", kind, … }`

| kind | Fields | Written as |
|---|---|---|
| compare | `op` (`>` `<` `>=` `<=` `=` `!=`), `left`, `right` (Side) | `left op right` |
| flag | `name`, `not` | `[not ]flag(name)` |
| carrying | `item`, `count` (≥ 1), `not` | `[not ]has(item)` or `has(item, count)` |
| knows | `lore`, `not` | `[not ]knows(lore)` |
| visited | `place`, `not` | `[not ]visited(place)` |
| at | `place`, `not` | `[not ]at(place)` |
| unlocked | `name`, `not` | `[not ]unlocked(name)` |
| drawn | `doc`, `not` | `[not ]drawn(doc)` |
| remembered | `name` (word or dotted), `op` (`=` `!=`), `value` (document name or quoted text) | `name op value` |

**Text condition** `{ t: "text", text, reason }`: kept exactly as written.

**Rules**:
- **Grouping:** a group's items are joined by its own `join` only. Mixed connections are always nested groups (research R3).
- **Writing:** a nested group is written in brackets, a group with one item without them, and empty groups not at all.
- **Untouched text:** an unchanged tree writes the original text back.
- **Root:** the whole field is a group. An empty root means "Always", and the key is removed.

## Side and calculation

**Side**: one of `{ t: "number", value }`, `{ t: "stat", name }`, `{ t: "count", item }`, `{ t: "turn" }`, `{ t: "runs" }`, `{ t: "remembered", name }`, `{ t: "dice", count, sides }` (only where dice are allowed), `{ t: "calc", tree }`.

**Calculation tree**: `{ t: "group", op, items }`, where `op` is one of `+ − × ÷ %`. Its items are Sides, other than `calc`, or nested groups. `+` and `×` chains are flattened; `−`, `÷` and `%` keep their order. Anything unsupported (a function call, a broken text) is a **text calculation** `{ t: "text", text, reason }`.

## Steps list (feature 002 lines, extended)

| Line | Fields |
|---|---|
| effect lines | As feature 002 (`add`, `take away`, `set`, `give`, `take`, `teach`, `remember`, `forget`, `go`, `say`, `end`) |
| **branch** | `{ word: "if", condition: text, then: [lines], else: [lines] }` |
| locked | As feature 002: kept untouched |

An amount part is a plain number, or a calculation text shown through a calculation field.

## Pop-up stack (in memory)

| Field | Meaning |
|---|---|
| `title` | Shown in the trail ("Only if", "Steps", "Calculation") |
| `draft` | A deep copy of the value being edited, which this level changes |
| `render(draft, ctx)` | The screen's content |
| `describe(draft)` | The sentence shown in the field that opened it |
| `resolve` | Hands the result to the level underneath (inner) or to the field (outermost) |

**Transitions**:
- `open` pushes a level.
- Done pops it and resolves with its draft. The level underneath redraws with that value in its own draft. At the outermost level, the field writes the document once.
- Cancel pops it and resolves `undefined`; the draft is discarded.
- Leaving the document with the stack open asks first if any draft differs from its starting value, then cancels every level.

## Remembered values (index addition)

`Editor.refs` gains the entity kind `value`: names kept with `let: { name: … }` or as a scene's `as: name`. Each has uses `keeps` (where it is set) and `checks` (conditions and calculations that read it). The variable discovery pop-up lists them.
