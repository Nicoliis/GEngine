# Data Model: Pulls, Tags and Kept Values in Workshop Mode

Everything is read from and written to the game's files (Principle V). Decisions are in [research.md](research.md).

## Tag

| Field | Meaning |
|---|---|
| `word` | As written on a card; compared with `Engine.norm` (case, spaces, dashes and underscores ignored). |
| `cards` | The elements carrying it (from `facts.tags`). |

Written in the `tags` key: a comma text (`tags: night, forest`) or a list, whichever the file used; a new key is a
comma text.

## Pull (one per stored name)

| Field | Meaning |
|---|---|
| `name` | The store-into name: the header key. Not a schema key of the card's kind, not reserved. |
| `how` | `one` · `unique` · `some` (with `count`, may repeat) · `some-unique` (with `count`) · `all`. |
| `count` | A whole number ≥ 2 for `some` and `some-unique`. |
| `from` | `{ folder }` · `{ list }` (a file whose lines are drawn) · `{ tags: [..], folder? }`. |

Written as one value: `name: /drawfrom(<folder|list>[, tag=t]…[, n])`, `/drawuniquefrom(...)`, `/all(...)`; with
`from.tags` and no folder, the first argument is the first `tag=` (whole game, research R1).

Validation (shown on the pin, plain words):
- the name is empty, reserved, or already a stat, a document, a `game.md` value or another stored name;
- the source has nothing to pull ("Nothing is tagged foe yet"), or fewer than `count`.

## Stored name (worked out, never stored)

| Field | Meaning |
|---|---|
| `name`, `card` | The pull and the card it is on. |
| `ref(fromCard)` | `name` on the game card or on its own card; `cardId.name` from another card. |
| `holds` | `one` (how = one or unique, from documents) · `several` · `word` (from a list). |
| `kinds` | The kinds of every element it can draw (place, item, lore, scene, page…). |
| `values` | Number values every element it can draw carries (for "foe's strength"). |

## Value of a card

A header key of the card that is not a schema key, not a pull, not reserved, with a plain number or word.
Read by the card itself as the bare name, and through a stored name as `stored.name`.

## Term of a comparison or sum (Workshop)

`{ sign, v }` where `v` is `stat` · `number` · `dice` · **`remembered`** (new to Workshop: `{ t: "remembered",
name }`, shown as "its price" or "foe's strength").

## Tools and quests

| Id | Label | Unlocked by |
|---|---|---|
| `tags-pulls` | Tags and pulling | quest `t-pulls` |
| `values` | Values | quest `t-values` |

Facts added: `tags` (normalised tag → element keys), `pulls` ([pull with card key]), `uses` (stored names and own
values read in text, name blanks, checks and amounts).
