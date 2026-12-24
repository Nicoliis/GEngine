# Quickstart: Validating the Condition Builder

Interfaces are in [contracts/](contracts/) and shapes are in [data-model.md](data-model.md). Only `game-example/files` and `tests/broken` are used.

## 1. Automated checks

Run `start.bat`, then open `http://127.0.0.1:8000/tests/` (or run `powershell -File tests\headless.ps1`). Every suite should pass.

| Suite | Proves |
|---|---|
| engine | xor, nand, nor truth tables and precedence; the rename notice |
| condition | Every example condition reads as checks; unchanged conditions write back identically (SC-002, SC-004); generated trees of up to four levels evaluate the same in the engine as in the builder for every true/false combination (SC-003) |
| calculation | Round trips; engine and builder compute the same values (SC-008) |
| steps | Branch lines round trip; unchanged lists keep their objects |
| popups | Inner Done, outermost Done writes once, Cancel discards that level and above, one undo entry, trail |
| layout | Four levels of nesting at 360 px: no sideways scroll, every control ≥ 44 px (SC-006) |
| 002 suites | Still green after the inline lines became fields; new tap counts recorded |

## 2. Manual walkthrough at 360 × 640 (device toolbar, touch)

Open `game-example/files` in the editor.

| # | Story | Do | Expected |
|---|---|---|---|
| 1 | US1 | `places/market` → Actions → "Buy bread" → tap "Only if" | The condition screen opens, showing one check "Coin is at least 1" |
| 2 | US1 | + Add a condition → "Check a flag" → met-peddler → is not set → Done | The field reads "Coin is at least 1 and met-peddler is not set". Play test: offered only when both are true |
| 3 | US2 | Add "carrying the pass" and "knowing the gate"; on the first of these, "Group with the next one"; set the group to "any of these" | The sentence reads "… and any of: carrying the pass, knowing the gate". Under 60 s (SC-001) |
| 4 | US2 | Change a connection to "xor" | The file holds `xor`, and play test agrees for every combination |
| 5 | US2 | Make a group "none of these" | The file holds `not ( … or … )` |
| 6 | US3 | `places/gate` → Header | "Can be entered if" reads "carrying the pass"; "Hidden while" reads "not knowing the gate" |
| 7 | US5 | `game.md` → after every decision → its "only if" | `turn() % 2 = 0`: the left side opens the calculation screen (turn number, remainder, 2) |
| 8 | US5 | `items/bread` card → "When used" | The steps screen opens; the amount 3 is an inline number; "use a variable instead" opens the variable pop-up |
| 9 | Stack | Steps → Only if → Calculation, change it, then Cancel at "Only if" | Back on Steps, with nothing from the cancelled levels kept |
| 10 | Stack | Steps → Only if → Done → Done | One undo entry; Undo restores the file exactly |
| 11 | US4 | Open a `tests/broken` condition with a mistake | Shown as text with its reason; saving changes nothing |

## 3. Hands-on check (SC-007)

Ask someone who has not read the guide to build, on a phone, a condition with a group and a mixed connection, for example "Coin is at least 2, and any of: carrying the pass, knowing the gate". Note whether they manage without help, and whether they can explain what it does from the builder's sentence.
