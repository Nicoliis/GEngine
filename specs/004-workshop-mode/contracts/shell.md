# Contract: Workshop shell and the editor app

How Workshop mode plugs into the existing editor page. Workshop mode depends only on what is listed here. The advanced editor's screens never depend on Workshop mode.

*Since spec 005*: Workshop mode's screens (top bar, note, board, stack, sheets, card, picker, stamp) are drawn by elements in `editor/elements/workshop/`; `editor/workshop/*.js` keep what they do and build no markup. This contract is unchanged.

## What `editor/app.js` adds to `Editor.app`

| Member | Behaviour |
|---|---|
| `save()` | Same as the Save button (folder or ZIP). |
| `undo()`, `redo()` | Same as the buttons. They return the change, or null. |
| `play(path?)` | Play test from `path`, or from the start when absent, with its own saves (R13). |
| `newGame({ workshop })` | With `workshop: true`, creates only `game.md` (`title: Untitled game`). Without it, behaves as today. |
| `openFolder()`, `openZip()` | Same as the buttons. |
| `onCheck(fn)` | Registers `fn(index, library, problems)`, called after every `check()`. Workshop mode uses it to rebuild facts, health, quests and badges. |
| `showMode(mode)` | `"workshop"` or `"advanced"`: shows that root, hides the other, keeps `state.current`, and stores `profile.mode`. |

**Moved**: `Editor.slugOf(name)`, the one rule for file names from names, moves from `flow.js` to `editor/schema.js`, which loads before both modes. `Editor.flows.slugOf` stays as an alias.

**Already present and reused**: `together`, `createDocument`, `open`, `check`, `isGame`, `folderOf`, `stem`, `titleOfDoc`, `documents`, `say`, `undoButtons`, `leavePopups`, `Editor.changed`, `Editor.reveal`, `Editor.state`.

## `Editor.workshop` (`editor/workshop/workshop.js`)

| Member | Behaviour |
|---|---|
| `show()` | Draws the top bar, board (or Stack), note, meter and drawer for the open game. |
| `hide()` | Closes any open sheet and stops listening for gestures. |
| `refresh()` | Called from `onCheck`. Redraws the cards that changed, recomputes facts, and updates the note, meter and badges. |
| `flip(path)` | Opens the card's writing side. |
| `reveal(path)` | Centres the board on a card and highlights it. |

**Top bar (phone, left to right)**: Save · Undo · Redo · Play · ⋯. The ⋯ menu holds Advanced editor, Open folder, Open ZIP, New game, Profile, Board/Stack. From 1024 px, Advanced editor and Board/Stack move out of ⋯. Every button has a text label or an `aria-label`.

## Mode rules

- `load()` ends with `showMode(profile.mode ?? "workshop")`.
- Switching while a Workshop sheet has typed text first commits the text (`Editor.history.flush()`). There is nothing to lose: text is written to `doc` as it is typed.
- Switching to the advanced editor while a pop-up there is open is not possible, because the pop-up is modal.
- `Editor.reveal(at)` from Workshop mode (Advanced pins, broken cards) calls `showMode("advanced")` first.
- Drafts: tapping a draft card calls `showMode("advanced")` and resumes the flow (`Editor.flow.resume(id)`).
