# Quickstart: validating Workshop Mode

## Prerequisites

- `start.bat` running (it serves on `http://127.0.0.1:8000/`).
- A phone, or a desktop browser's device mode at **360 × 640** with touch. Then a desktop window of 1280 × 800 or larger.
- A **fresh profile**: in the browser's developer tools, remove `localStorage["editor-profile"]`, or use a private window.
- Fixtures: `game-example/files/` (folder) or `game-example/compress.zip`. Never the local `Games/` folder.

## Automated

1. Open `http://127.0.0.1:8000/tests/`, or run `powershell -File tests\headless.ps1`.
2. Expect every suite to pass, including the new ones: `workshop-layout`, `pins`, `facts`, `profile`, `workshop-ui`. The guarantees are listed in [contracts/pins.md](contracts/pins.md) and [contracts/progress.md](contracts/progress.md).
3. Expect the existing round-trip and `layout` suites still to pass, so the advanced editor is unchanged.

## Manual walkthrough, phone first (360 × 640, touch)

| # | Do | Expect |
|---|---|---|
| 1 | Open `/editor/`, then **New game** | Workshop mode, the board holds only the game card, and the note shows **Quest 1 of 8** with **Start**. At most 6 actions are visible (SC-002) |
| 2 | Follow quest 1: write a title and opening text on the game card | The quest is stamped done, and **Try it** shows the title screen |
| 3 | Quests 2–3: a place, then **+ Pin → Leads to → New…** a second place | Two cards joined by a string. Quest 3 is done, and the health meter shows a percentage |
| 4 | Quest 4: an item, given by *Player can* [Pick it up]: [give] [item] | Items and *Player can* are offered while quest 4 is in progress (marked "new to you") and stay unlocked after it. The picker shows where each name is used before you choose it. Try it starts at the place that gives it |
| 5 | Quests 5–8: a stat changed by eating, a scene with two different actions, a place *Locked until* [carries] [key], an ending | Each is stamped at its own step. After quest 8, the rank is **Storyteller** and suggestions appear |
| 6 | **Play** from the start | The game plays through to its ending |
| 7 | **Save** (ZIP on the phone), then load the ZIP in the player | It loads with zero problems |
| 8 | ⋯ → **Advanced editor** | The same game, at the same document, with undo still holding the session's changes. **Workshop** brings you back |
| 9 | Open `game-example/` | Every document is a card, and the strings match its paths. Health reads **100%**. Every chapter quest is done |
| 10 | Flip *Clearing* (in the woods; its *Read the old marker* action has a branch) | The branch shows as an **Advanced** pin with plain words. Tapping it opens the advanced editor at that action |
| 11 | **+ New card** → place *Attic*, with no path to it (undo afterwards) | Health drops below 100%, and the reachability check names Attic. Tapping it centres the board on the card. After undo it reads 100% again |
| 12 | **Stack** toggle, then pinch and drag the board | The same cards in a pile, with strings as chips. On the board there is no page scroll and every card is tappable |
| 13 | Turn on reduced motion in the system, then earn a badge | The badge appears in the drawer without animation, and the praise line is announced |
| 14 | Profile → **Start over** | After a confirmation the rank, unlocks and badges reset. The game's files are unchanged (nothing to save) |

## Desktop (1280 × 800)

- A flipped card opens as a side sheet, and the board stays visible.
- Mouse wheel zooms, arrow keys pan, and **0** fits.
- Tab reaches every control, with a visible focus ring.

## Done when

All suites pass, steps 1–14 behave as listed on a phone and then on desktop, and SC-001 has been tried by one writer new to the engine (the time taken is noted in the plan's follow-up).
