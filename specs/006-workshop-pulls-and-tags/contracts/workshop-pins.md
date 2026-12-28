# Contract: the Tags, Pull from… and Values pins, and stored names

**Files**: `editor/workshop/pins/pulls.js` (new: three pin families), `editor/workshop/stored.js` (new: the stored
names list), `editor/workshop/pins.js` (term kind `remembered`), `editor/workshop/card.js`,
`editor/workshop/picker.js`, `editor/workshop/facts.js`, `editor/workshop/tools.js`, `editor/workshop/quests.js`,
elements in `editor/elements/workshop/`.

## Pins (registered like every pin: `def: { id, fits, tool, label, explain, single, find, draft }`)

| Id | Fits | Tool | Sentence |
|---|---|---|---|
| `tags` | every kind but game | `tags-pulls` | *Tags:* [night ✕] [forest ✕] [+ tag] |
| `pull` | every kind | `tags-pulls` | *Pull* [one, never twice] *of* [elements tagged foe] *, store into* [foe] · "3 can be pulled" |
| `values` | every kind but game | `values` | *Values:* [price] *is* [4] ✕ · [rations] *is* [3] ✕ · [+ value] |

New blank kinds a pin part may use (each an element): `tags` (`tags-blank`), `source` (`source-blank`),
`values` (`values-blank`), `value` (`value-blank`: a number or a value name).

## Stored names

```text
Editor.workshop.stored.list(docs, library) -> [{ name, card, holds, kinds, values, from, how }]
Editor.workshop.stored.ref(stored, fromCard) -> "foe" | "market.special" | "special"
Editor.workshop.stored.forKind(kind, fromCard) -> [stored]          one element, every candidate of that kind
Editor.workshop.stored.numbers(fromCard) -> [{ label, write }]      own values ("its price"), pulled values ("foe's strength")
```

## Guarantees (tested in `tests/pulls.test.js`)

1. **Round trip**: every pull the pin can build, and every draw in a header value of the sample game, opens as
   the same pin and is written back byte for byte when nothing changes; anything else stays Advanced, unchanged.
2. **Locality**: a pin changes only its own key (`tags`, the pull's key, the value keys); other keys keep their
   order and spelling; renaming a pull moves its key in place.
3. **Same meaning as the engine**: every written pull is read by `Engine.parseCommand` and drawn by the engine with
   no problems; tags compare with `Engine.norm`.
4. **Pickers**: a stored name is offered for a kind only when it holds one element and every candidate is of that
   kind; a value is offered only when every candidate carries it as a number.
5. **Own values**: on a card with values, `coin >= price` and an amount `price` show as pins ("its price"), not
   Advanced.
