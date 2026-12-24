# Quickstart: Validating the Sharp & Quick Editor

How to prove the feature works. Interfaces are in [contracts/](contracts/) and shapes are in [data-model.md](data-model.md). Only `game-example/` and `tests/broken/` are used; `Games/` is never touched.

## 1. Automated checks

1. Run `start.bat`.
2. Open `http://127.0.0.1:8000/tests/`, or run `powershell -File tests\headless.ps1`.

**Expected**: every suite passes, the feature 001 suites included.

| Suite | Proves |
|---|---|
| flows | Every flow writes a document that loads with zero new problems and plays as its summary says (SC-005) |
| lines | Effect and condition ↔ line round-trips are exact; unexpressible values stay untouched |
| summary | Card parts and "Also:" lines for every `game-example` document |
| history | Undoing everything after create, edit, rename and delete leaves every file byte-identical, and saving then writes nothing (SC-009) |
| layout | At 360 × 640: no sideways scroll, every control ≥ 44 px, every step screen fits; one column at 1023 px, three at 1024 px (SC-003, SC-006) |
| views (additions) | Card-first opening; drafts survive a reload; queued flows run in order |
| roundtrip (001) | Opening and saving through cards leaves files byte-identical (SC-007) |

## 2. Manual walkthrough on a phone-sized window

In Edge or Chrome, open the device toolbar at 360 × 640 with touch emulation. Open `http://127.0.0.1:8000/editor/`, then **Open a folder** and choose `game-example`.

| # | Story | Do | Expected |
|---|---|---|---|
| 1 | US1 | **+ New** → Item → "Tonic" → a description → Consumable → `add` Food 5, `take away` Nerve 2 → skip, skip → **Done** | At most 12 taps, counting each Next, plus typing; under 30 s (SC-001). The card reads "Tonic — consumable. When used: +5 Food, −2 Nerve." |
| 2 | US1 | **+ New** → Item → "Elixir" → … → when used: type "Sanity" in the stat part → **Create the stat Sanity** → finish | The item finishes with "Sanity (new)". The stat flow for Sanity starts at once, with its name filled in and 5 and 10 offered. Done returns to Elixir's card |
| 3 | US1 | Start an item and leave at step 3, then reload the page | "Unfinished: (item)" is listed. Tapping it resumes at step 3 with the answers kept |
| 4 | US2 | **+ New** → Place → "Mill" → connections: tap Village → add an action "Grind flour": `needs` flag met-peddler, `take away` Coin 1, `give` Bread 1 → **Done** | The problems list is unchanged, and Play test works. Count the taps against building the same in the 001 tabs (SC-004: at least 50% fewer) |
| 5 | US2 | **+ New** → Scene → offers documents → tap the folder `origins` | The summary reads "Offers a choice of everything in origins" |
| 6 | US3 | Open `items/bread` → tap "+3 Food" → change it to 4 → **Done** | At most 3 taps (SC-002). In the Text tab only that value changed |
| 7 | US3 | Open `woods/clearing` | The card shows its actions. The nested branch of "Read the old marker" is an "Also:" line that opens the Actions tab at that spot |
| 8 | US4 | At 360 px, open any document | A single column; "☰ Documents" and "⚠ Problems" open as panels |
| 9 | US4 | Widen the window to 1023, then 1024 px | One column, then three |
| 10 | US5 | In a "when used" step, choose the word `give` | Exactly an item part and a quantity (1) appear |
| 11 | Undo | Make three changes in two documents, then press Undo three times | Each undo says what it reverted and opens that document. Afterwards **Save** reports "Nothing to save." |
| 12 | New game | **New game** | The game's own flow opens first: title → where play starts → every turn (optional) |

## 3. Hands-on check (SC-008)

Ask someone who has not used the editor to build an item, a stat and a place with an action, on a phone, without help. Note the time, the places where they hesitate, and whether they would call it quick or cumbersome.
