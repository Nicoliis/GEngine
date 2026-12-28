# Contract: pulling from tagged elements across the whole game

**Files**: `engine/run.js` (`bagRequest`, `bag`, `draw`), `engine/library.js` (`everything`), `engine/check.js`,
`editor/refs.js` (`bagNode`), GUIDE.md §2.

## Language

| Written | Gives |
|---|---|
| `/drawfrom(tag=foe)` | One element tagged foe, from the whole game |
| `/drawuniquefrom(tag=foe, tag=night)` | One element tagged foe **and** night, never twice in the run |
| `/drawuniquefrom(tag=foe, 2)` | Two different ones |
| `/all(tag=foe)` | Every element tagged foe, as a list |
| `/drawfrom(enemies, tag=foe)` | Unchanged: inside the folder `enemies` |

"The whole game" is every document except `game.md` and folder index documents; `available:` applies as for any
bag.

## Guarantees (tested in `tests/engine.test.js` and `tests/check.test.js`)

1. A tag-only draw gives only documents carrying every listed tag; unique draws never repeat within a run, per tag
   set; `all` gives every one, in path order.
2. Nothing tagged: the checker reports `Nothing in the game is tagged "foe" to draw from.` on the document; a run
   reports it as for an empty bag.
3. Every existing draw (folder, file, folder with tags) gives the same results as before (seeded runs of the
   sample game are unchanged).
4. The index of references shows the draw as a pile node "Everything tagged foe" whose members are the tagged
   documents, so the board's strings and the map follow.
