# Contract: Condition, calculation and steps models, fields, and the pop-up stack

**Files**:
- `editor/condition.js`, `editor/calculation.js`: tree models;
- `editor/lines.js`: steps, extended with branch lines;
- `editor/popups.js`: the stack;
- `editor/fields.js`: the one-line fields;
- `editor/screens/condition.js`, `editor/screens/calculation.js`, `editor/screens/steps.js`: the construction screens.
  - *Since spec 005*: the pop-up, the screens and the fields are drawn by elements in `editor/elements/popups/` and
    `editor/elements/fields/`; these files keep what they do and build no markup. This contract is unchanged.

## Models (no page code; testable alone)

```text
Editor.condition.read(text, { dice }) -> Group | { t: "text", text, reason }
Editor.condition.write(tree, original) -> text | undefined     undefined: empty (remove the key)
                                                               returns `original` unchanged when the tree equals read(original)
Editor.condition.connect(group, index, join) -> Group          the connection between items index and index+1; restructures (research R3)
Editor.condition.wrap(group, index) -> Group                   "group with the next one"
Editor.condition.unwrap(group, index) -> Group                 "ungroup"
Editor.condition.setting(group, "all" | "any" | "none" | "notAll") -> Group
Editor.condition.evaluate(tree, truth) -> boolean              the builder's own meaning, for the equivalence tests
Editor.condition.sentence(tree) -> string                      through Editor.words

Editor.calculation.read(text, { dice }) / write(tree, original) / evaluate(tree, values) / sentence(tree)

Editor.lines.fromEffects / toEffects                           as feature 002, plus branch lines { word: "if", condition, then, else }
```

## Fields

```text
Editor.fields.condition(value, set, ctx, { dice = false, title }) -> HTMLElement
Editor.fields.calculation(value, set, ctx, { dice = false, title }) -> HTMLElement
Editor.fields.steps(value, set, ctx, { title }) -> HTMLElement
Editor.fields.number(value, set, ctx, { dice, title }) -> HTMLElement   inline number, plus "use a variable instead"
```

- Each is a `<button>` showing the sentence ("Always" or "Nothing yet" when empty), with `aria-label` "<title>: <sentence>. Change it".
- Clicking opens `Editor.popup.open`. On the outermost Done, `set(next)` is called once, and only if the value changed.

## Pop-up stack

```text
Editor.popup.open({ title, value, render(draft, api), describe(draft) }) -> Promise<value | undefined>
  api.redraw()          redraw this level after a change to the draft
  api.open(...)         open a level above (same signature); resolves into this level
Editor.popup.depth -> number
Editor.popup.dirty -> boolean   true if any open level's draft differs from its starting value
Editor.popup.cancelAll()
```

- **The dialog:** one `<dialog id="popup">`, full screen below 1024 px, a large dialog from 1024 px.
- **Header:** the trail of titles, each earlier title a button that cancels back to that level.
- **Footer:** Done and Cancel; Escape is Cancel.
- **Undo:** the outermost Done produces one undo entry through the field's single write.

## Screens

- **Condition screen**:
  - **Rows:** one row per check or group, each check with its kind button (opening the grouped list of kinds with explanations), its parts, and its own sentence.
  - **Joins:** a connection button between rows (and / or / xor / nand / nor, each with words).
  - **Groups:** shown as framed blocks with the setting button (all / any / none / not all), "Ungroup", "+ Add a condition" and "+ Add a group".
  - **Row actions:** every row has ↑, ↓, "Group with the next one" and ✕.
  - **Whole:** the sentence for the whole condition, and "Edit as text".
- **Calculation screen**: values and operators in order, with brackets as groups, each value a number field or a variable button; "Edit as text".
- **Steps screen**: feature 002's line editor, with branch lines whose condition is a condition field and whose then/else are nested step lists; amounts are number or calculation fields; "Edit as text" (YAML of the list).
