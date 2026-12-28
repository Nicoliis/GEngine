# Implementation Plan: Pulls, Tags and Kept Values in Workshop Mode

**Branch**: `006-workshop-pulls-and-tags` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-workshop-pulls-and-tags/spec.md`

## Summary

Bring the engine's draws, tags and a card's own values into Workshop mode as pins with blanks. One small engine
change lets a draw by tag search the whole game. Everything else the engine already reads: Workshop learns to
show it (no more Advanced pins for these forms) and to offer stored names and values in its pickers.

- **Engine** (R1): `/drawfrom(tag=foe)` and friends draw from every document carrying the tags.
- **Pins** (R2–R4): Tags, Pull from… (store into the header key), Values; a card's own values and pulled values as
  a new comparison/amount term kind (`remembered`, already in the editor's models).
- **Stored names** (R5): one list, worked out from the files, feeds the picker, sums, amounts and the text's
  + Insert.
- **Learning** (R7): tools `tags-pulls` and `values`, quests `t-pulls` and `t-values`, facts for their checks.
- **Elements** (R8): new blanks and menus as `.html` elements; screen baselines extended.

## Technical Context

**Language/Version**: HTML, CSS and JavaScript (ES2022), no build step.
**Primary Dependencies**: none; the engine is shared with the player.
**Storage**: the game's files only; the author profile gains two tool ids.
**Testing**: `tests/index.html` run headless (`tests/headless.ps1`); new `tests/pulls.test.js`, additions to
`tests/engine.test.js`, `tests/check.test.js`, `tests/workshop-ui.test.js`, `tests/screens.test.js`.
**Target Platform**: modern browsers via `start.bat`; phone first (360 px), desktop fully supported.
**Project Type**: static web application (engine, player, editor).
**Performance Goals**: stored names and facts worked out after every check with 200 documents without a visible
delay (they reuse the index of references).
**Constraints**: byte-identical round trip of unchanged documents; only owned keys rewritten; plain words; no
syntax typed by the author; every visual element an `.html` file.
**Scale/Scope**: 1 engine change (≈30 lines), 3 pin families, 1 stored-names module, 5 new elements, picker
extensions, 2 tools, 2 quests, tests and GUIDE.md.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Maintainability | One new engine form reusing every draw rule; new pins follow the pin registry; one new module for stored names. | ✅ |
| II. Experience | Sentences with blanks, plain-words warnings, pickers instead of typing; 360 px and 44 px targets for every new control. | ✅ |
| III. Coherence | Pulls read with `Engine.parseCommand`; tags with `Engine.norm`; values with the existing `remembered` model; one stored-names list feeds every picker. | ✅ |
| IV. Tests | Engine and checker tests for the tag pull; round-trip and picker tests for the pins; quest tests; screen baselines for the new pins. | ✅ |
| V. Files are the truth | Pins own only their keys; stored names and facts are worked out, never kept; nothing per game in the profile. | ✅ |
| VI. Visual elements in HTML | New blanks, menus and picker sections are elements in `editor/elements/workshop/`. | ✅ |

Post-design re-check: no deviation; no complexity to justify.

## Project Structure

```text
specs/006-workshop-pulls-and-tags/   plan, research, data-model, quickstart, contracts/, tasks (next)

engine/run.js, engine/library.js, engine/check.js     tag-only draws (R1)
editor/refs.js                                        pile node for a tag-only draw
editor/workshop/stored.js            NEW              stored names and values (R5)
editor/workshop/pins/pulls.js        NEW              Tags, Pull from…, Values pins (R2–R4)
editor/workshop/pins.js                               term kind "remembered"
editor/workshop/card.js, picker.js, facts.js, tools.js, quests.js
editor/elements/workshop/            NEW              tags-blank, source-blank, values-blank, value-blank, insert-menu
                                                      (and changes to amount, results, card-face, picker, pin)
tests/pulls.test.js                  NEW
GUIDE.md                                              §2 tag-only draws; Workshop mode: tags, pulls, values
```

## Delivery

| # | Step | Gate |
|---|---|---|
| 0 | Record screen baselines of the current Workshop (already recorded; add new scenarios after their pins exist) | suite green |
| 1 | Engine tag-only draws + checker + refs | engine/check tests |
| 2 | Stored names + Tags pin + Pull from… pin + source/tags blanks + picker kinds | round-trip tests |
| 3 | Values pin + own values and pulled values as terms and amounts + value blank | own-values tests |
| 4 | + Insert in text; pulled names in name blanks; unknown references | picker tests |
| 5 | Tools, quests, facts; board strings; GUIDE.md; screen scenarios | quest tests, baselines |

## Complexity Tracking

None.
