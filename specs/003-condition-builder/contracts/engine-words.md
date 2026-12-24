# Contract: xor, nand and nor in conditions

**File**: `engine/expression.js`, plus a notice in `engine/check.js`.

## Language

| Written | True when |
|---|---|
| `a xor b` | exactly one of a, b is true |
| `a nand b` | not both a and b are true (`not (a and b)`) |
| `a nor b` | neither a nor b is true (`not (a or b)`) |

**Precedence**:

```text
or | xor | nand | nor     loosest, left to right
and
comparisons  = != < > <= >=
+ -
* / %
```

`not` is a prefix, as today. The new words always give `true` or `false`.

## Compatibility

- Every condition that does not use the new words means exactly what it meant before.
- **Documents named after the new words:** a document whose id is `xor`, `nand` or `nor` can no longer be named bare in a condition. `Engine.check` reports it: `"<id>" is now a word of conditions (xor, nand, nor). Rename this document so conditions can name it.`
- **GUIDE.md §6** documents the words, their meanings and the precedence, under a note that marks the change to the file format.

## Tests (`tests/engine.test.js`)

- Truth tables of all three words.
- `a and b xor c` reads as `(a and b) xor c`.
- `a xor b or c` reads as `(a xor b) or c`.
- The baseline checker output is unchanged for `game-example/files` and `tests/broken`. The new notice is covered by a new case in `tests/broken/`.
