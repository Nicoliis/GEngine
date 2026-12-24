# Contract: `Engine.walk` and `Engine.schema`

**Files**: `engine/schema.js`, `engine/walk.js` (new). `engine/check.js` is rewritten on top of
them.

**Consumers**: `engine/check.js`, `editor/refs.js`.

Both files stay free of the page: no DOM, no `window`, no `document` (Principle I). They are
loaded after `expression.js` and before `run.js` in both `index.html` and `editor/index.html`.

## `Engine.schema`

```text
Engine.schema.keys(type)  -> [{ key, role, link?, options?, default? }]
                              keys for that type plus the common keys
Engine.schema.role(type, key) -> role | undefined   (key compared with Engine.norm)
Engine.schema.isEffects(key)  -> true for any on-* key (on-enter, on-turn, on-use...)
Engine.schema.CONDITION_FUNCTIONS = { has: "item", count: "item", flag: "flag",
  visited: "place", at: "place", knows: "lore", unlocked: "unlock", drawn: "any" }
Engine.schema.EFFECT_TARGETS = { flag: "flag", unflag: "flag", unlock: "unlock",
  gain: "item", lose: "item", learn: "lore", go: "place", open: "place",
  close: "place", connect: "place", stats: "stat", set: "stat" }
```

**Roles**: `condition`, `effects`, `names`, `number`, `choice`, `text`, `raw`.

**Invariants**:
- `on-*` keys are always role `effects`.
- `actions` is a list of `{ label, if, blocked, once, free, do }`, where `if` has role
  `condition` and `do` has role `effects`.
- Defaults match what `run.js` actually does. A test checks each one against a built run.

## `Engine.walk(doc, visitor, options?)`

Visits one library document (`{ key, path, meta, body, type }`) in a fixed order: the header in
key order, then the prose. It calls only the visitor methods that are defined.

```text
visitor.condition({ text, tree, trail })         tree = Engine.parseExpression(text);
                                                  if parsing fails: visitor.error({ message, trail })
visitor.effect({ verb, value, trail, action })    one per effect verb, including nested then/else
visitor.name({ text, link, trail, action })       a document name in a names-role key or a
                                                  document-target effect
visitor.command({ text, name, args, trail })      a /command(...) anywhere in a value
visitor.proseCode({ text, tree, trail })          {{ ... }} in the prose ({{if x}} gives x)
visitor.proseLink({ text, trail })                [[name]] or [[name|label]]
visitor.error({ message, trail })                 anything unreadable; the walk continues
```

**Arguments**:
- `trail`: array path into `meta` (`["actions", 0, "do", 1, "then", 0, "flag"]`), or
  `["body"]` for prose.
- `action`: when inside an action, `{ index, label }`. Otherwise `null`.

**Guarantees**:
- It never throws for author mistakes. Those arrive as `visitor.error`.
- It visits only what is written, and never resolves commands or draws.
- `then` and `else` are walked as nested effect lists. `if` inside an effect is reported as a
  condition.

## The rewritten `Engine.check(library)`

Its behaviour MUST be identical to the current `check.js`: the same problems, the same
messages, the same `where`, the same order. A baseline test captures the current output on
`game-example/` plus the broken documents in `tests/broken/`. Any intended change in messages is a
separate change, not part of this feature.
