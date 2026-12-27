# Data Model: Workshop Mode

Everything here is **derived from the game's files** and rebuilt after every change, except the **Author profile**, which is the one stored item (constitution v1.3.1, Principle V). Names in `code` are the planned identifiers.

## Card (derived)

One per document in `Editor.state.docs`, plus one per advanced-editor draft.

| Field | Meaning |
|---|---|
| `path` | the document's path, or `draft:<id>` for a draft |
| `kind` | `game`, `place`, `scene`, `item`, `stat`, `lore`, `list`, `page`, `section` (from `type`, `entrance`, list-only files and `game.md`) |
| `title` | the plain name (`Editor.app.titleOfDoc`) |
| `excerpt` | the first paragraph of the text, cut to about 80 characters |
| `marks` | any of `draft`, `new` (no text and no pins yet), `problem` (with count), `broken` (header cannot be read) |
| `pos` | `{ band, row, col }` from the layout (R3) |

**Rules**:
- There is exactly one card per document.
- A draft card never takes part in facts, health, quests or badges.
- A `broken` card opens the advanced editor's Text view (spec acceptance 2.6).

## String (derived)

| Field | Meaning |
|---|---|
| `from`, `to` | card paths (or a bag pile id) |
| `kind` | `both`, `oneway`, `entrance`, `choices`, `start`, `joined` (a move from an action), `possible` (a draw from a bag) |
| `at` | the place in the file that makes it (`{ path, trail }`) |

Strings come from `Editor.refs` `index.links` unchanged. `{{…}}` targets that cannot be worked out draw no string.

## Layout (derived, pure)

`layout(index, docs) → Map(path → { band, row, col })`. The bands are `story`, `unreached` and `drawers` (R3).

**Properties tested**:
- The output depends only on the inputs.
- Adding or removing one card changes positions only after it in its own row or column.

## Pin definition (code, registered)

| Field | Meaning |
|---|---|
| `id` | e.g. `leads-to`, `player-can`, `locked-until` |
| `fits` | the card kinds it applies to |
| `tool` | the tool that must be unlocked to **add** it (existing instances are always shown) |
| `label`, `explain` | for the **+ Pin** list: the plain name and one line |
| `find(doc)` | the instances: `[{ trail, value, advanced?: reason }]` |
| `parts(instance)` | the sentence as text and blanks: `{ text }` or `{ blank: kind, value }` |
| `set(doc, instance, change)` | writes a change, touching only the instance's trail |
| `add(doc)` / `remove(doc, instance)` | adds or removes an instance |
| `claims` | the header keys (or list entries) this pin accounts for |

## Pin instance (derived)

`{ pin, trail, parts, advanced: false }`, or an **Advanced pin**: `{ trail, sentence|null, advanced: true }`. Advanced pins hold the header keys and list entries no pin claims, plus values a pin hands back because it cannot show them in full (R5).

**Rule**: a card's pins, normal and Advanced together, account for every header key except `name`, `type`, and the text, which are on the card face.

## Simple condition (derived)

A condition tree from `Editor.condition.read` is **simple** when it is one `and` group, or a single check, of these kinds:
- carrying (with optional count);
- compare (stat vs number);
- flag (set or not);
- knows;
- visited.

The group must have no `not`. Any other tree makes its pin Advanced.

## Tool (code)

| Field | Meaning |
|---|---|
| `id` | start: `card:game`, `card:place`, `card:page`, `paths`, `write`, `play`; chapter: `card:item`, `give-take`, `actions` (quest 4), `card:stat`, `stat-change` (quest 5), `card:scene` (quest 6), `conditions` (quest 7), `endings` (quest 8); teaching quests: `card:lore` (`t-lore`), `secret` (`t-secret`), `flags` (`t-flags`). Lists, draws, remembered values, unlocks, every-turn steps, sections and theme have no tool in this release |
| `label`, `explain` | for **More tools…** |
| `quest` | the quest that teaches it |
| `start` | true for the tools unlocked from the beginning (`card:game`, `card:place`, `card:page`, `paths`, `write`, `play`) |

## Facts (derived, pure)

`facts(index, library, problems)`. See research R8 for the fields. It is the single input to health, quests, badges and suggestions.

## Health check (code) and result (derived)

- **Definition**: `{ id, label, test(facts) → { status: "pass"|"fail"|"na", docs: [path], say: string } }`.
- **Result**: the list of check results, plus `percent` (or `null` before the first place).

## Quest (code)

| Field | Meaning |
|---|---|
| `id` | `q1-first-page` … `q8-the-end`, `t-lore`, `t-secret`, `t-flags` for teaching quests, or `s-<rule>-<subject>` for suggestions |
| `chapter` | `1`, or `null` for a suggestion |
| `aim`, `teaches`, `explain` | plain sentences |
| `steps` | `[{ say, target, sample? }]`, where `target` is a `data-coach` value |
| `done(facts)` | true when the files do what was asked |
| `unlocks` | tool ids it teaches |
| `uses` | tool ids its steps need that it does not teach; lent with `unlocks` while the quest is in progress |
| `tryAt(facts)` | the path where Try it starts |

**States, derived per game for the profile**:

```
locked-by-order (an earlier chapter quest is open)
   → current
   → done (done(facts) is true)
   ⇄ undone again (done(facts) became false, shown with a reason; tools stay unlocked)
current → skipped (Skip, I know this: recorded in profile.skipped, tools unlocked)
```

**When a quest first turns done**: its id joins `profile.questsDone`, its tools are unlocked, the stamp plays, and Try it is offered.

## Badge (code) and earning (profile)

- **Definition**: `{ id, name, hint, earned(facts) }`.
- **Starting set**: `first-place`, `first-string`, `first-branch`, `locked-door`, `secret-place`, `three-endings`, `lore-keeper`, `roll-of-dice`, `never-forget`, `clean-desk`.

**When a badge first turns true**: `profile.badges[id] = { game: title, date }`, and the celebration plays once. A badge is never removed by game changes.

## Author profile (stored: `localStorage["editor-profile"]`)

```
{
  v: 1,
  unlocked:   [toolId],               // tools unlocked (start tools are implicit)
  questsDone: [questId],              // quests completed at least once, in any game
  skipped:    [questId],              // chapter quests skipped with "I know this"
  badges:     { badgeId: { game: "<title>", date: "YYYY-MM-DD" } },
  mode:       "workshop" | "advanced",
  view:       "board" | "stack" | null   // null = choose by size
}
```

- **Rank (derived)**: *Apprentice* for 0–2 chapter quests done or skipped, *Journeyman* for 3–5, *Storyteller* for 6–8, and *Loremaster* for the whole chapter plus 5 suggestion quests done.
- **Rules**:
  - It holds no game content (only ids, titles and dates).
  - It is never written to a game folder or ZIP.
  - Losing it only resets unlocks, rank and badges.
  - **Start over** clears it after confirmation.
  - **Unlock everything** adds every tool id.
