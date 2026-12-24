# Implementation Plan: Editor Multi-View

**Branch**: `001-editor-multi-view` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-editor-multi-view/spec.md`

## Summary

Today the editor shows each document as one long form. This feature splits it into focused
views of the same document, plus seekers and a map:

- **Views**: Text, Header (fixed, optional and author's own attributes), Actions (restrictions
  and steps in plain words) and Map (walkable graph of place links).
- **Seekers**: flags, stats, items, lore, places and unlocks. Each shows every use of a thing
  before the author picks it.

**Technical approach**:
1. Extract a page-free **walker** (`Engine.walk`) and **key schema** (`Engine.schema`) into the
   engine. Rebuild `check.js` on them with identical output.
2. Build an editor-side **reference index** from the walker, rebuilt in full on each debounced
   change. Every view, seeker and the map read it.
3. Split the current `forms.js` along its existing seams into one file per view, behind a small
   view registry.
4. Add a browser-run **test suite** with no install. Its fixtures are a new, purpose-written game
   in `game-example/` and a few deliberately broken documents. The author's games in `Games/`
   stay local, ignored by git, and are never read or touched.

Details are in [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript (ES2022+, as already used: optional chaining, `Object.hasOwn`,
`structuredClone`, Unicode regex). HTML5 and CSS (`light-dark()`, `color-mix()`).

**Primary Dependencies**: none, by constitution. Browser APIs only: `<dialog>`, SVG,
File System Access API (Chrome/Edge, with a ZIP fallback), `DecompressionStream`.

**Storage**: the game's text files, read and written by the editor. Session interface state is
kept in memory. The existing folder-collapse state stays in `localStorage`. No new persistent
store.

**Testing**: new `tests/` page with a tiny built-in runner, opened at `/tests/` through
`start.bat`. Optional `tests/headless.ps1` runs it in the installed Edge.

**Target Platform**: current Chrome and Edge (full), other modern browsers (ZIP save fallback),
served from `127.0.0.1` by `start.bat`.

**Project Type**: static browser application in three parts: engine library, player interface,
editor. No backend.

**Performance Goals**: view switch and post-edit refresh (index, problems, view) under 0.5 s at
200+ documents (SC-005). Reference index rebuild under 50 ms at about 130 documents.

**Constraints**:
- No build step and no dependencies (Constitution I).
- Byte-identical save of untouched documents (Constitution V, FR-032).
- The engine stays free of the page.
- Keyboard and accessibility for all new controls (Constitution II).

**Scale/Scope**:
- Games of up to a few hundred documents.
- 5 views, 6 seeker kinds, 1 map.
- About 10 new or split editor files, 2 new engine files, 1 rewritten engine file
  (`check.js`), and a new `tests/` folder.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Pre-research | Post-design |
|---|---|---|---|
| I. Maintainability First | No build or dependencies; part boundaries kept; one-step extension; every new file justified | ✅ The plan adds only plain JS files. The views registry mirrors `elements/` | ✅ `walk.js` and `schema.js` stay page-free. Views are one file each. `run.js` is untouched (R7 scope limit) |
| II. Rich Experience | Plain words; pick, don't type; never lose work; immediate feedback; focused views; keyboard and accessibility | ✅ The feature exists for this | ✅ `words.js` phrases conditions and effects. Seekers preview uses before confirming. Text kept on unreadable header. Map nodes are focusable buttons with a text-list twin. Comment-loss warning (R10) |
| III. Code Quality and Coherence | One implementation per concept; small functions; author mistakes kept apart from failures | ✅ The walker replaces lists duplicated between the checker and the editor | ✅ `check.js` and `refs.js` share `Engine.walk`. Names normalised only by `Engine.norm`. Documents resolved only by `Library.find`. `forms.js` split rather than grown |
| IV. Tests Keep the Parts Coherent | Browser suite with no install; fixture games versioned; tests ship with the change | ⚠️ Repo has no tests and no versioned game. Step 0 adds `tests/` and the purpose-written `game-example/`. `Games/` stays local by the user's decision | ✅ Suites listed in R9 and the quickstart. The checker baseline test guards the refactor |
| V. Files Are the Source of Truth | Index derived and never saved; rewrite only on change; unknown keys kept; format unchanged | ✅ No format change | ✅ The data model stores nothing outside the files. Round-trip suite enforces byte identity and meaning |

**Result**: PASS. The one pre-research ⚠️ is a known gap recorded in the constitution, closed by
step 0 of this plan, not a deviation. Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-editor-multi-view/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R10
├── data-model.md        # Phase 1: documents, schema, references, entities, map, view state
├── quickstart.md        # Phase 1: automated and manual validation
├── contracts/
│   ├── engine-walk.md   # Engine.walk, Engine.schema, check.js parity
│   ├── views.md         # view registry, applies-rules, tab bar
│   └── seekers.md       # Editor.refs, Editor.words, Editor.seek
├── checklists/
│   └── requirements.md  # spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
engine/
├── schema.js            # NEW: key roles, defaults, condition and effect targets (page-free)
├── walk.js              # NEW: Engine.walk(doc, visitor) (page-free)
├── check.js             # REWRITTEN on walk.js; identical output
└── … (unchanged: core, metadata, files, library, expression, commands, effects, run, store, markup, ui, session)

editor/
├── index.html           # tab bar, toolbar "Seek" menu, seeker dialog, new script tags
├── app.js               # opening, list, saving, problems, play test; adds tabs, view memory, reveal()
├── controls.js          # NEW (from forms.js): h(), input, area, select, raw, names
├── schema.js            # NEW: labels, hints, fixed or optional per type (presentation only)
├── refs.js              # NEW: reference index, entities, warnings, map graph
├── words.js             # NEW: plain-words phrases for conditions and effects
├── seekers.js           # NEW: the seeker dialog, all kinds, pick and survey modes
├── views.js             # NEW: view registry
├── views/
│   ├── text.js          # whole-file text (from app.js draw())
│   ├── header.js        # fixed, optional and own attributes (from forms.js fields)
│   ├── actions.js       # actions and every on-* list (from forms.js actions and effects)
│   ├── map.js           # centred graph, breadcrumb, link list
│   └── list.js          # list-of-lines editor (from forms.js listEditor)
├── write.js, zip.js     # unchanged
├── editor.css           # tabs, seeker, map styles
└── forms.js             # REMOVED once its parts are moved

tests/
├── index.html           # NEW: runs every suite in the browser
├── runner.js            # NEW: tiny runner (test, assert, equal, summary)
├── fixtures.js          # NEW: loads game-example/ and tests/broken/ via the server listing (never Games/)
├── game-example.expect.json  # NEW: expected entity and use counts for game-example
├── baseline/check.json  # NEW: problems from the pre-refactor checker
├── broken/              # NEW: small broken documents for checker parity
├── engine.test.js, check.test.js, games.test.js, roundtrip.test.js,
├── refs.test.js, words.test.js, views.test.js
└── headless.ps1         # NEW: optional, runs the page in installed Edge, exit code = result

game-example/            # NEW, versioned: "The Lamplighter's Errand", 23 documents (research R11)
Games/                   # UNCHANGED: author's local games, git-ignored, never read or modified
GUIDE.md                 # editor section updated (views, seekers, map); points to game-example/ as the copyable example
```

**Structure Decision**: keep the existing three-part layout (`engine/`, `elements/`,
`editor/`). Engine knowledge that both the checker and the editor need goes into `engine/`,
page-free. Everything visual goes into `editor/`, with one file per view under
`editor/views/`. Tests live in a new top-level `tests/` folder served by the same local server.
The fixture game lives in a new top-level `game-example/` folder. `Games/` is outside the
feature's scope entirely.

## Implementation order (input to /speckit-tasks)

0. **Foundation for Principle IV**:
   - Write `game-example/` (research R11) and its `tests/game-example.expect.json`.
   - Add `tests/` with the runner, fixtures, `tests/broken/`, and the games, roundtrip and
     engine suites.
   - Capture `baseline/check.json` from the current checker.
1. **Engine extraction**: `schema.js` and `walk.js`, then rewrite `check.js` until the baseline
   matches exactly.
2. **Editor split, no behaviour change**:
   - `controls.js`, the views registry and the tab bar;
   - move fields to `header.js`, actions and effects to `actions.js`, the list editor to
     `list.js`, and source to `text.js`;
   - remove `forms.js`.
   - Round-trip and views tests stay green (US1 delivered).
3. **Index and words**: `refs.js` and `words.js`, with tests on `game-example` and
   `tests/broken/`.
4. **Seekers**: flag and stat seekers wired into the Actions view (US2), then the Header view
   groups and seeker use (US3).
5. **Map** (US4).
6. **Remaining seekers** and the toolbar survey mode (US5).
7. **Finish**: comment-loss warning, GUIDE.md update, performance spot-check, quickstart run.

## Complexity Tracking

No violations. The constitution's known gap (no tests, no versioned fixture game) is closed by
step 0 with `tests/` and `game-example/`. `Games/` stays local by the user's decision.
