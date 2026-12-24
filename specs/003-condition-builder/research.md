# Research: Condition Builder

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-24

The stack is fixed: plain browser JavaScript, no build step, no dependencies (constitution I), and seven clarifications settled the behaviour, so nothing in the Technical Context is open. The decisions below are design choices within those limits.

Facts from the current code:
- `engine/expression.js` has precedence levels `or < and < comparisons < + - < * / %`. `and` and `or` return one of their operands (JavaScript short-circuit), and `not` is a prefix operator.
- `game-example/files` has 12 distinct conditions. Of them, `food < 10` uses "smaller than" and `turn() % 2 = 0` needs a calculation side; every one is representable once sides can be calculations.

---

## R1. xor, nand and nor in the engine

**Decision**: in `engine/expression.js`:
- **Tokens**: `xor`, `nand` and `nor` are added as operator tokens, alongside `and`, `or` and `not`.
- **Precedence**: they join the loosest level, `["or", "xor", "nand", "nor"]`, left-associative, so `a and b xor c` reads `(a and b) xor c`.
- **Results**: they return booleans. xor is `Boolean(a) !== Boolean(b)`, nand is `!(a && b)`, nor is `!(a || b)`.
- **Checker**: nothing changes, since it parses through `Engine.parseExpression`.
- **Old games**: a document whose id is `xor`, `nand` or `nor` could be used as a word before and no longer can. The checker reports any such document id in plain words ("'nor' is now a word of conditions; rename this document"), which is the "editor reporting the old form" route of constitution Principle V.
- **Guide**: GUIDE.md §6 lists the three words with their meanings.

**Rationale**: the user chose new words (clarification 1). Putting them at the `or` level keeps every existing condition's meaning unchanged, and the builder always writes brackets wherever connections are mixed (R3).

**Alternatives considered**:
- *Each word at its own level.* Rejected: harder to explain, and no gain, because the builder brackets everything.
- *Short-circuit operand results, as `and`/`or` give.* Rejected: these operators have no natural operand to return.

## R2. One condition tree, read from the engine's own parse

**Decision**: `editor/condition.js` turns a condition's text into a tree through `Engine.parseExpression`, and back into text.

**The tree:**
- **Group** `{ join, not, items }`:
  - `join` is one of `and | or | xor | nand | nor`, homogeneous within a group;
  - `not` reverses the group;
  - `items` holds checks or groups.
- **Check**, one of these kinds:
  - `compare { op, left, right }`, where op is one of `> < >= <= = !=` and each side is a Side;
  - `flag { name, not }`;
  - `carrying { item, count, not }`;
  - `knows { lore, not }`;
  - `visited { place, not }`;
  - `at { place, not }`;
  - `unlocked { name, not }`;
  - `drawn { doc, not }`;
  - `remembered { name, op: = | !=, value }`.
- **Side**: `number | stat | count(item) | turn | runs | remembered | dice | calc` (R4).

**Reading** walks the parse tree:
- **Chains:** chains of the same associative operator (and, or, xor) are flattened into one group.
- **nand and nor are not associative,** so they stay binary groups.
- **`not ( … )` around** a group sets `not` on it.
- **`not` before** a name function sets the check's `not`.
- **Name functions** map to checks.
- **Comparisons:** a comparison whose left side is a word that names no stat, compared to a name with `=` or `!=`, is a `remembered` check. Any other comparison is a `compare`.
- **Anything else** (an unknown function, a broken text, arithmetic outside a comparison) makes the whole condition a **text condition**, with the reason from the parse or from the unsupported node.

**Rationale**: one model, read the engine's way (FR-018), means the builder cannot disagree with play. Homogeneous groups make "what you see is how the engine reads it" structural (FR-011).

## R3. Changing one connection restructures, so mixing is always visible

**Decision**: the per-connection choice between items `i` and `i+1` is applied by rebuilding the group from its flat sequence `x0 op1 x1 op2 x2 …`. The rebuild uses the engine's own precedence (`and` tighter; the rest left-associative) and produces a tree of homogeneous groups. So setting "a **and** b **or** c" gives `or[ and[a, b], c ]`, shown as a framed "all of: a, b" group inside "any of".

**Writing text**:
- items are joined with ` <join> `;
- any nested group is written in brackets, as are `not ( … )` and a reversed group;
- a single item in a group is written without brackets;
- empty groups are dropped.

**Untouched conditions are never rewritten.** The field keeps the original text, and the tree is written back only when it differs from the tree read from that text (FR-015).

**Group settings** are derived as follows: all = `and`, any = `or`, none = `or` reversed, not all = `and` reversed (FR-010).

## R4. Calculations

**Decision**: `editor/calculation.js`, with the same read-from-parse approach.

- **Tree**: `{ op: + − × ÷ %, items }` groups.
- **Values**:
  - `number`, `stat`, `dice { count, sides }`, `count(item)`, `turn`, `runs`;
  - `remembered` (a dotted word such as `caravan.meals`, or a plain word that names no stat).
- **Reading:** unary minus on a number is a negative number. Functions such as `min()`, `max()` or `abs()`, or anything else unsupported, make it a **text calculation** with a reason.
- **Writing:** canonical spacing, brackets only for nested groups. Untouched calculations keep their text.

**Where calculations appear:**
- a comparison side (FR-021);
- an effect amount: a `stats`/`set` value, a `gain`/`lose` count, or a `/roll( )`.

A plain number stays an inline number field (FR-001b). Anything else shows as a one-line sentence that opens the calculation screen.

## R5. Steps lists, with branches

**Decision**: `editor/lines.js` (feature 002) gains a `branch` line, `{ word: "if", condition: text, then: [lines], else: [lines] }`.
- `fromEffects` reads `{ if, then, else }` entries into branch lines (recursively) instead of locking them; `toEffects` writes them back.
- The losslessness guarantee of 002 still holds: an unchanged list returns the same value, and an unchanged entry keeps the same object.
- Lines that remain unexpressible (`let`, `connect`, `/command(...)` destinations, dynamic names) stay locked, as in 002.

**The steps screen** shows lines and branches with their nesting:
- a branch's condition is a one-line field that opens the condition screen;
- an amount is a number field, or a one-line calculation field.

## R6. One pop-up stack for every construction screen

**Decision**: `editor/popups.js` keeps a stack of screens shown in a single full-screen `<dialog id="popup">`. Below 1024 px it fills the screen; from 1024 px it is a large centred dialog. Its API is `Editor.popup.open({ title, value, render, describe }) → Promise<value | undefined>`.

The dialog shows:
- the trail of titles ("Steps › Only if › Calculation");
- the top screen;
- **Done** and **Cancel**.

**Done and Cancel:**
- Inner Done resolves the inner promise and redraws the screen below, which holds the new value in its own draft.
- Only the outermost Done resolves to the field opener, which writes the document once and calls `Editor.changed()`. That makes one history entry, as in 002 (FR-024).
- Cancel at any level resolves `undefined` and discards that level's draft and everything above it.
- Each screen edits a **deep copy** of its value, so Cancel never touches the document.

**Leaving:** when `app.js` opens another document while the stack is open, it asks first if a draft changed, then treats it as Cancel.

**Rationale**: one dialog, re-rendered, avoids nested native modals and makes the trail and the shared Done/Cancel trivial (FR-023).

## R7. Discovery pop-ups reuse the seekers; variables get a new kind

**Decision**: picking a name (stat, item, flag, lore, place, document) opens `Editor.seek(kind)` from feature 001, extended with "Create the … *name*" for stats, items, places and lore. Creating one queues a quick flow through the 002 runner's queue (or a new draft when no flow is running); flags are used at once.

A number field's "use a variable instead" opens `Editor.seek("variable")`, a new seeker kind that lists, grouped:
- stats;
- "how many of … are carried" for each item;
- the turn number and the number of earlier runs;
- remembered values: new `value` entities in `Editor.refs`, indexed from `let` keys and scenes' `as`;
- "a calculation…", which opens the calculation screen.

"New variable" offers a stat (queued) or a remembered value (asks its name; written where it is first kept, which the author confirms).

**Rationale**: the seekers already show descriptions and uses (FR-001c, FR-001d). A seeker is its own small modal on top of the pop-up dialog, which native dialogs handle.

## R8. One-line fields everywhere

**Decision**: `editor/fields.js` provides one button-like control per kind:
- `Editor.fields.condition(value, set, ctx, { dice })`;
- `Editor.fields.calculation(value, set, ctx, { dice })`;
- `Editor.fields.steps(value, set, ctx)`.

Each shows the plain-words sentence ("Always" when empty), has an accessible name, and opens its pop-up.

**Where they replace current controls:**
- `views/header.js`: condition-role keys.
- `views/actions.js`: an action's "Only if", "What it does", and every `on-*` list.
- feature 002's `common.lines` steps (conditions and step lists).
- The card opens the pop-up directly for condition and step parts (US3 AC4).
- Dice are allowed only in branch conditions inside steps and in effect amounts. They are not allowed in `if` on actions, `access`, `hidden`, `available`, `choose-if`, `use-if` or prose (R12 of the spec's edge case).

## R9. Plain words

**Decision**: `editor/words.js` phrases the trees, not text: a check's sentence; group sentences such as "all of: …", "any of: …", "none of: …", "not all of: …", "exactly one of: a, b" for xor and "neither a nor b" for nor; calculation sentences ("the turn number, remainder after dividing by 2"). The existing `Editor.words.condition(text)` keeps working by building the tree first.

## R10. Tests

| Suite | Covers |
|---|---|
| `engine.test.js` | xor, nand, nor truth tables; precedence (`a and b xor c`); the checker's rename notice |
| `condition.test.js` | Every `game-example` condition reads as checks (100%, above the 90% target) and writes back identically when unchanged; for generated trees up to four levels with every connection, the engine evaluates the written text exactly as the tree's own evaluator over all true/false assignments of its leaves (SC-003); restructuring on a mixed connection; reversed groups; text conditions keep their text and give a reason |
| `calculation.test.js` | Read and write round trips; the engine computes the same value as the tree evaluator for generated calculations |
| `steps.test.js` | Branch lines round trip; the clearing's nested branch reads into branch lines and writes back as the same object when unchanged |
| `popups.test.js` | Stack semantics: inner Done, outermost Done writes once, Cancel discards the level and above, one undo entry, the trail |
| Additions to `layout.test.js` | Four levels of nesting at 360 px: no sideways scroll, every control at least 44 px; the condition screen and the variable pop-up included |
| 002 suites | Updated where inline lines became fields. The example item's tap count is measured again and recorded (spec Assumption) |
