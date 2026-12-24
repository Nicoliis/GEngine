# Quickstart: Validating Editor Multi-View

How to prove the feature works end to end. Shapes and interfaces are in
[data-model.md](data-model.md) and [contracts/](contracts/). The fixture game is described in
[research.md](research.md) R11.

## Prerequisites

- Windows with Python (for `start.bat`) and Chrome or Edge.
- The versioned example game in `game-example/` (plan step 0).
- Every check below uses only `game-example/` and `tests/broken/`. Nothing reads or changes the
  author's local games in `Games/`.

## 1. Automated checks

1. Run `start.bat`.
2. Open `http://127.0.0.1:8000/tests/`.
   - **Expected**: every suite is green, and the summary line reads `N passed, 0 failed`.
   - Headless alternative: run `tests\headless.ps1` from the repository root. It prints the same
     summary and exits with code 0 only when all tests pass.

| Suite | Proves |
|---|---|
| engine | Parser and expressions unchanged; schema defaults equal what a run does |
| check | Rewritten checker reports exactly the baseline problems on `game-example` and `tests/broken/` |
| games | `game-example` loads with 0 problems; 200 seeded random runs, no failure, no dead end |
| roundtrip | Opening and saving all 23 documents unchanged is byte-identical, including the CRLF file and the commented header (SC-003); a full header rewrite of each keeps every value's meaning |
| refs | Entity and use counts equal `tests/game-example.expect.json`; unpaired flags in `tests/broken/` are flagged, with none flagged in `game-example` (SC-006); reachability from the start |
| words | Plain-word phrases for conditions and effects |
| views | Correct tabs per document type; header groups; focus navigation |

## 2. Manual walkthrough

Open `http://127.0.0.1:8000/editor/`, then **Open folder** and choose `game-example`.

| # | Story | Do | Expected |
|---|---|---|---|
| 1 | US1 | Open `places/village` | Tabs: Text, Header, Actions, Map. Open `stats/food`: Text, Header and Actions (it has `on-empty`), but no Map. Open `lists/greetings`: Text and List only |
| 2 | US1 | Change Food's `max` in Header, switch to Text | The new value is in the text. Change it back; the document is no longer marked as changed |
| 3 | US1 | In Text, break the header (delete a colon) | Other tabs disabled with the reason; text kept as typed |
| 4 | US2 | Toolbar → Seek → Flags, highlight `lamp-lit` | Set once (`items/lantern`, when used). Cleared once (`woods/hollow`, on enter). Checked twice (`woods/clearing` action, `woods/hollow` prose). Following a use opens that document at that spot. Under 15 s (SC-001) |
| 5 | US2 | In `places/market`, add an action that requires `met-peddler`, changes Coin and Food, and goes to `places/road`, all by seekers | No name typed. The problems list does not grow. "Play from this document" works. Under 2 minutes (SC-002) |
| 6 | US2 | Stat-seeker: pick Food, add, `-1d4` | The step reads "Take away 1d4 from Food"; Food's description is shown before confirming |
| 7 | US3 | Header of `stats/coin` | Start, minimum, maximum and display under Fixed. Maximum shows "none", and display shows "number" as the engine default |
| 8 | US3 | Header of the commented document, change one value | The comment-loss warning appears once |
| 9 | US4 | Map of `places/village`: click Road, then Gate, then Woods, then Hollow | Each click recentres the map. The breadcrumb steps back. Woods leads in through its entrance, the clearing (SC-004) |
| 10 | US4 | Map of `places/road` | `events` appears as one random node, plus a second filtered by `tag=weather`. Expanding lists each event as a possible link. The gate link shows "only with the pass" in plain words |
| 11 | US4 | Map of `places/market` | "Go home" appears as a destination decided during play (`{{origin.home}}`), not as a missing place |
| 12 | US5 | Toolbar → Seek → Items | Bread, pass and lantern, each with where it is given, taken, used and checked |
| 13 | FR-032 | Open every document without editing, then save | "Nothing to save." `git status` shows `game-example/` unchanged |

## 3. Performance spot-check (SC-005)

Make a scratch copy of `game-example` outside the repository and duplicate its documents to 200
or more. Switching tabs and editing a value must update the view and the problems list in under
half a second.
