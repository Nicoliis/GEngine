# Implementation Plan: Weighted Tables

**Branch**: `007-weighted-tables` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-weighted-tables/spec.md`

## Summary

A new document kind, **table**, whose rows (an element, a tag, another table, or nothing) carry whole-number
weights. The engine reads a table as a pile and draws from it by weight, flattening nested tables and tag shares
into weighted leaves (research R1–R2). The checker reports broken rows and cycles. Workshop mode gets a Table card
with a Rows pin showing each row's chance beside its typed weight, "a table" as a Pull from… source, and a result
**Give one from [table]** that draws each time it happens. A quest teaches it and unlocks the Tables tool.

## Technical Context

**Language/Version**: HTML, CSS and JavaScript (ES2022), no build step.
**Primary Dependencies**: none.
**Storage**: the game's files (`type: table`, `entries:`).
**Testing**: in-browser suite run headless; new `tests/tables.test.js`; additions to engine, checker and screen tests.
**Target Platform**: modern browsers via `start.bat`; phone first.
**Project Type**: static web application.
**Performance Goals**: chances and flattening recomputed on every change with tables of up to 50 rows without delay.
**Constraints**: seeded runs deterministic; existing draws unchanged; only owned keys rewritten; plain words.
**Scale/Scope**: engine (~80 lines), checker rules, lines model word, 2 Workshop modules, 2 elements, menus,
tool, quest, facts, tests, GUIDE.md.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Maintainability | One new document kind read through the existing bag path; flattening in one engine function reused by the editor for chances. | ✅ |
| II. Experience | Rows as sentences, weight typed with its chance beside it, plain-words warnings, 44 px targets. | ✅ |
| III. Coherence | The card's chances come from the same flattening as the engine; lines read and write the result through `editor/lines.js`. | ✅ |
| IV. Tests | Statistical draw tests (seeded), checker tests, round-trip and chance tests, quest test, screen scenarios. | ✅ |
| V. Files | Tables are files; nothing stored elsewhere. | ✅ |
| VI. HTML elements | `rows-blank`, `table-blank` as elements. | ✅ |

## Project Structure

```text
engine/schema.js, library.js, run.js, check.js        type table, table bags, weighted draws, checks
editor/lines.js                                       "give from" line
editor/workshop/tables.js           NEW               chances for the card (calls the engine's flattening)
editor/workshop/pins/tables.js      NEW               Rows pin
editor/workshop/layout.js, card.js, workshop.js, tools.js, quests.js, facts.js, picker.js
editor/elements/workshop/rows-blank.html, table-blank.html   NEW
tests/tables.test.js                NEW
```

## Complexity Tracking

None.
