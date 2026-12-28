# Data Model: Weighted Tables

## Table (a document)

```yaml
---
type: table
name: Chest loot
entries:
  - pick: gold-ring
    weight: 1
  - tag: common-loot
    weight: 10
  - table: rare-loot
    weight: 2
  - nothing: true
    weight: 5
---
```

| Row field | Meaning |
|---|---|
| `pick` | One element, by name (as any name the engine finds). |
| `tag` | Every available element carrying the tag shares the row's weight equally. |
| `table` | Another table; its own chances split this row's weight. |
| `nothing` | `true`: a draw landing here gives nothing. At most one per table in Workshop mode. |
| `weight` | A whole number ≥ 0; absent means 1. |

## Leaf (worked out when drawing, never stored)

`{ value, doc | null, weight }`: an element (`value` is its reference) or nothing (`value` ""). Leaves of the same
element add up. Chance = weight / total of all leaves.

## Result line "Give one from"

`{ word: "give from", table: "<table name>" }` ⇄ `gain: /drawfrom(<table name>)`.

## Tool, quest, facts

| Id | Label | Unlocked by |
|---|---|---|
| `tables` | Tables | quest `t-tables` |

Facts: `tables` (table keys), `weightedTables` (keys of tables with ≥ 2 rows of different weights),
`tableUses` (table keys drawn by a pull or a "Give one from").
