# Contract: Part lines

**File**: `editor/lines.js` (no page code in its conversion functions, so they can be tested alone)

```text
Editor.lines.WORDS                                -> the fixed word list with the parts each needs (spec Story 5)
Editor.lines.fromEffects(value)                   -> [Line]   value: one effect, a list, or a sentence (say)
Editor.lines.toEffects(lines, original)           -> value    rebuilds only the entries that came from lines, keeps locked ones in place,
                                                              and returns `original` itself (the same object) when nothing changed
Editor.lines.fromCondition(text)                  -> [Line] | null     null: not expressible (the caller shows "Opens in Actions")
Editor.lines.toCondition(lines)                   -> string            "flag(lamp-lit) and coin >= 2"
Editor.lines.describe(line)                       -> string            plain words, through Editor.words
Editor.lines.control(lines, onChange, ctx)        -> HTMLElement       the editor for a list of lines (one row each, a word button first)
```

**Mapping**: as in research R4.

**Guarantees**:
- `toEffects(fromEffects(v), v)` returns `v` itself (the same object, not a copy) for every value.
- `toCondition(fromCondition(t))` equals `t` for every expressible condition in the `game-example` documents.
- A line never writes a key outside its word's effect or condition.

**The line editor**:
- A row starts with the word as a button that opens a choice of words.
- Then come only that word's parts. Each part with names is filtered as you type, with "Create the … *name*" when nothing matches, which queues it (FR-007).
- Amounts have − and + buttons and accept typing.
- Changing the word keeps the parts the new word shares (Story 5 scenario 2).
