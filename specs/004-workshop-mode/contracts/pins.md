# Contract: Pins

`Editor.workshop.pins` (`editor/workshop/pins.js`) is a registry, plus the one function that turns a document into the pins on its card. *Since spec 005*, a pin on the card is drawn by `editor/elements/workshop/pin.html`; this contract is unchanged.

## Registry

```
pins.register(def)              // def: see data-model "Pin definition"
pins.of(doc, kind) → [instance] // every pin instance on this card, then the Advanced pins
pins.offer(kind, offered) → [def]   // what "+ Pin" lists: fits(kind), tool in `offered` (unlocked plus lent by the quest in progress), not already full
```

## Guarantees (tested in `tests/pins.test.js`)

1. **No loss**: for every document of `game-example/`, `pins.of()` followed by writing the document with no `set` call gives back the same text, byte for byte.
2. **Coverage**: every header key except `name` and `type` is claimed by a pin or shown as an Advanced pin. Inside `actions` and `on-*` lists, every entry is too.
3. **Locality**: `set(doc, instance, change)` changes only `instance.trail`. Other keys keep their order, their spelling (the author's `useIf` or `use-if`), and their values.
4. **Same meaning as the engine**:
   - result lists go through `Editor.lines.fromEffects` and `toEffects`;
   - conditions go through `Editor.condition.read` and `write`;
   - pins never parse text themselves.
5. **Advanced is sealed**: an Advanced pin offers only "Open in the advanced editor". Its value is never rewritten by Workshop mode.

## First pins

| Pin | Fits | Tool | Sentence |
|---|---|---|---|
| `title` | game | `card:game` | *Called* [title] |
| `starts-at` | game | `card:game` | *Play starts at* [place or scene] |
| `leads-to` | place | `paths` | *Leads to* [place] (two-way) |
| `one-way` | place | `paths` | *A one-way path to* [place] |
| `player-can` | place, scene | `actions` | *Player can* [label] *(only if* [condition]*)*: [results] |
| `on-enter` | place, scene | `actions` | *On entering*: [results] (with *the first time only* as a toggle that switches between `on-enter` and `on-first-enter`) |
| `locked-until` | place | `conditions` | *Locked until* [condition], *saying* [message] |
| `secret-until` | place | `secret` | *Hidden until* [condition] (written as `hidden: not (…)`, and read back from it when simple) |
| `used-up` | item | `card:item` | *Used up when used* / *Kept when used* |
| `when-used` | item | `card:item` | *When used*: [results] |
| `usable-if` | item | `conditions` | *Can only be used if* [condition] |
| `stat-range` | stat | `card:stat` | *Starts at* [n], *never below* [n], *never above* [n or none] |
| `shown-as` | stat | `card:stat` | *Shown as* [a bar / a number / hidden] |
| `runs-out` | stat | `endings` | *When it runs out*: [results] |

**Results available in [results]**, by tool:

| Tool | Results |
|---|---|
| `write` | say |
| `give-take` | give, take |
| `stat-change` | add, take away, set |
| `paths` | go to |
| `card:scene` | leave the scene |
| `endings` | end the story |
| `card:lore` | teach |
| `flags` | remember, forget |

**Condition checks available in [condition]**, by tool:
- `give-take`: carries.
- `stat-change`: stat compared with a number.
- `flags`: flag set or not.
- `card:lore`: knows.
- `paths`: has visited.

Adding a pin later is one new file in `editor/workshop/pins/` and one `<script>` tag.
