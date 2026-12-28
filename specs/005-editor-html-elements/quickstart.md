# Quickstart: validating Editor Visual Elements in HTML

How to check each step of the move. Formats and guarantees are in [contracts/](contracts/), and the parts of the
editor are described in [data-model.md](data-model.md).

## Prerequisites

- Windows with Microsoft Edge or Chrome, and Python 3 (for the local server).
- From the repository root, run `start.bat`. The editor is at `http://127.0.0.1:8000/editor/` and the tests at
  `http://127.0.0.1:8000/tests/`.

## 1. Before moving an area: record its baselines

1. Make sure the area's scenarios are listed in `tests/screens.test.js` (see
   [screen-baseline.md](contracts/screen-baseline.md)).
2. With the area **not yet moved**, open `http://127.0.0.1:8000/tests/?record=screens&only=<area prefix>`.
3. Copy the JSON shown into `tests/baseline/screens.json` and commit it on its own:
   `test: record screen baselines for <area>`.

Expected: `tests/` shows all scenarios of that area passing against the new baseline.

## 2. After moving an area: run every check

```powershell
powershell -File tests\headless.ps1
```

Expected:
- `N passed, 0 failed`.
- **Round-trip and sample games**: every sample loads with zero problems, and opening and saving every document
  without changes gives byte-identical files.
- **Screen baselines**: every scenario of the moved area matches, and unmoved areas still match.
- **Rule test**: the moved files are gone from the not-yet-moved list, and no other editor .js file builds markup.

## 3. Look at it in the real editor

At 360 CSS px wide with touch (device mode in the browser's tools), then at desktop width:

1. Open `game-example` (Open folder, or Open ZIP).
2. Visit every screen of the moved area, and compare it with the previous version (`git stash` or a second
   checkout) side by side.
3. Check:
   - no horizontal page scroll;
   - touch targets at least 44 × 44;
   - the same layout as the previous version;
   - focus is visible;
   - keyboard use works the same.
4. Type in a field while the problems list updates (for example, change a stat's `max` to a word, then back).
   Expected: no lost character, the cursor stays where it was, and any open picker stays open.

## 4. Check escaping and failure

- Rename a document to `<b>bold</b> & "quotes" ${x}`. Expected: every screen shows exactly that text.
- Temporarily rename one file in `editor/elements/` and reload. Expected: in its place the editor shows "The
  editor part "<name>" could not be loaded: …", and everything else works.
- Open `editor/index.html` straight from disk. Expected: "This page needs a local server: close it and run
  start.bat."

## 5. Add a new element (SC-005)

1. Create `editor/elements/views/name-only.html` with a header comment, a `<template>` showing the open
   document's file name, and a `<script>` registering a view.
2. Add `"views/name-only"` to the list in `editor/index.html`.
3. Reload and open two documents. Expected: a "Name" tab shows each document's name. No other file was changed.
4. Remove both changes.

## Done when

- The not-yet-moved list in `tests/rule.test.js` is empty, and `Editor.h` and `Editor.fill` no longer exist.
- `powershell -File tests\headless.ps1` passes.
- GUIDE.md describes editor elements and how to add one.
