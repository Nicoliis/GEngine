# Research: Workshop Mode

Decisions taken while planning [spec.md](spec.md). Each one: what was chosen, why, and what was rejected.

## R1. Where Workshop mode lives

**Decision**: on the same page as the advanced editor (`editor/index.html`), as a second root (`#workshop`) beside `#work`. Its code goes in a new folder, `editor/workshop/`, under one namespace, `Editor.workshop`. Switching modes hides one root and shows the other. Both roots read and write the same `Editor.state.docs`, the same `Editor.history` and the same drafts.

**Rationale**: FR-002 requires unsaved changes, undo history, drafts and the document in view to carry over in both directions. On one page that comes for free, because there is one copy of the game in memory. A folder of its own keeps the new code apart from the advanced editor's, mirroring `editor/views/` and `editor/flows/`.

**Rejected**:
- A separate page (`editor/workshop.html`): the game would have to be handed between pages (storage or URL), which risks losing work, and it would mean a second load path.
- Changing the advanced editor's screens in place: the spec keeps the advanced editor unchanged.

## R2. What is reused, and what is designed fresh

**Decision**:
- **Screens, designed fresh.** Clarification: "today's flows are not good, don't use them as a base", and FR-032. Workshop mode uses none of: `flow.js`, `flows/*`, `summary.js`, `views/card.js`, `popups.js`, `fields.js`, `screens/*`, `seekers.js`' seeker dialog, or `controls.js` widgets beyond the `h()` element helper.
- **Models without a screen, reused**, because Principle III requires one implementation per concept:
  - `Engine.*`: reader, checker, `walk`, `parseExpression`, run and play test.
  - `Editor.readDocument` and `Editor.writeDocument`: header rewriting only on change, unknown keys kept (Principle V).
  - `Editor.refs`: the index of references, which already knows entities, uses, links, endings, reachability, dead ends and warnings.
  - `Editor.lines.fromEffects` and `toEffects`: the lossless converter between effects and lines. Only the converter is reused; its `control()` screen is not.
  - `Editor.condition.read`, `write` and `evaluate`: the condition tree. Its screen is not reused.
  - `Editor.words`: plain words for conditions and effects, used for Advanced pin descriptions.
  - `Editor.history`, `Editor.drafts` (read only, see R7) and the `Editor.app` operations: create, rename, delete, save, play.

**Rationale**: the author's objection is to how editing looks and feels. A second effect converter or condition parser would be the drift Principle III forbids (an editor that reads a header differently from the engine).

**Rejected**: reusing `summary.js` for the card face. It is tied to flow step definitions, which are being left behind.

## R3. Board layout

**Decision**: a pure function, `Editor.workshop.layout(index, docs)`, returns a position for every card. It works as layered bands:

1. **Story band**:
   - Row 0 is the game card.
   - Row 1 is where play starts.
   - The rows after that come from a breadth-first walk over `index.links` (both, oneway, entrance, choices, joined, start) from the start. The row is the walk distance.
   - Within a row, cards are ordered by the average column of their parents in the row above (one barycentre pass), with ties broken by path. That keeps the order stable.
2. **Not reached yet**: places and scenes the walk did not reach, in one row, ordered by path.
3. **Drawers**: the cards that are not places, grouped in columns by kind (items, stats, lore, lists, pages). Each column is ordered by path. Bags show as a pile at the head of their members' group.

Card size is fixed (a grid unit), so a position is `{ col, row }` times the grid unit. Same files give the same positions. Adding a card only shifts the cards after it in its own row or column (FR-007, acceptance 1.3).

**Rationale**: deterministic, no stored state (clarification: auto-laid out), cheap at 200 documents (one walk plus sorts), and easy to test as a pure function.

**Rejected**:
- Force-directed layout: not deterministic, and cards jump around after small edits.
- Reusing `views/map.js`' radial layout: it is centred on one document, not the whole game, and it is a screen.

## R4. Board rendering, pan and zoom

**Decision**:
- **Drawing**: cards are absolutely positioned `<button>`-headed `<article>`s inside one `.board` element. One `<svg>` layer under them draws the strings (straight lines with a small sag for "string"; `marker-end` arrow for one-way; `stroke-dasharray` for draws).
- **Pan and zoom**: one CSS `transform: translate() scale()` on `.board`, driven by Pointer Events. One pointer pans. Two pointers pinch-zoom around their midpoint. A mouse wheel zooms. Arrow keys pan, `+` and `−` zoom, and `0` fits. Zoom is limited so a card never drops below 44 px tall when tapped (zoom ≥ 0.5 with 88 px cards). **Fit** may go lower, but cards are not tappable below the 44 px zoom; there, a tap zooms in instead (spec acceptance 1.4).
- **The page itself** never scrolls (`touch-action: none` on the board viewport only).
- **Stack** is a plain vertical list of the same card components, grouped by kind, with strings as chip buttons. It is the default when Fit would make cards smaller than 44 px on the current screen (spec edge case at 200 documents).

**Rationale**: no dependency (Principle I). HTML cards keep text, focus and accessible names native (FR-029). The SVG is decoration (`aria-hidden`), because Stack's chips and the card's own pins carry the same information in words.

**Rejected**: a canvas, because it gives no native focus or accessible names, and text has to be hit-tested by hand.

## R5. The card's writing side and pins

**Decision**:
- **The flipped card** (`editor/workshop/card.js`) holds three things:
  - the name, as a single-line `input`;
  - the text, as an auto-growing `textarea` bound to `doc.body`;
  - the pins.
- **The flip** shows the card as a sheet: full screen below 1024 px, and a side sheet beside the board from 1024 px. There is a short flip animation, which is removed under reduced motion.
- **Pins** are declarative modules in `editor/workshop/pins/`, registered with `Editor.workshop.pins.register(def)`, one file per family:
  - `game.js`: title, opening text, where play starts.
  - `paths.js`: leads to (two-way) and one-way exit.
  - `actions.js`: *Player can …*, *On entering …*, *The first time …*, *When used …*, *When it runs out …* (lists of results).
  - `locks.js`: *Locked until …* with its message, *Secret until …*.
  - `items.js`: used up or kept, usable only if.
  - `stats.js`: starts at, lowest, highest, shown as.
- **What a pin declares**: the kinds of card it fits, the tool it needs, how to find its instances in a document (`find(doc) → [{ trail, value }]`), its sentence as parts and blanks, and how to write a change back.
- **Results inside a pin** (say, give, take, add, take away, set, remember, forget, go, leave the scene, end, teach) are read and written with `Editor.lines.fromEffects` and `toEffects` (R2).
- **Simple conditions** are read with `Editor.condition.read`. A tree is "simple" when it is one `and` group (or a single check) of the kinds carrying, compare (one side a stat, the other a number), flag, knows or visited, with no `not` on the group. Otherwise it is not simple.

**Coverage and Advanced pins (FR-034)**: after every pin has claimed its trails, every key of the header (and every list entry inside `actions` and `on-*` lists) not claimed becomes an **Advanced pin**. A pin also hands a value back as Advanced when it cannot show all of it: a non-simple condition, a result list holding something `fromEffects` keeps as raw, a branch, or a `{{…}}` name. The Advanced pin shows `Editor.words`' plain sentence when it has one, and otherwise "Something more". Tapping it calls `Editor.reveal({ path, trail, view })` after switching to the advanced editor.

**Writing**: a pin edits `doc.meta` in place, then calls `Editor.changed()` for typing or `Editor.app.together()` for a change that touches several documents (for example *New…* in a blank). The header is rewritten only if its meta changed, which `writeDocument` already guarantees. Keys the pin did not touch keep their order and spelling (`Editor.Controls.keyOf` finds the author's own spelling of a key).

**Rationale**: the same "one file per extension, registered" pattern as views and flows (Principle I, one-step extension). Coverage by subtraction guarantees that nothing on a card is invisible or lost (FR-034, Principle V).

**Rejected**:
- Showing raw YAML for anything unknown: the spec asks for a sealed pin with plain words.
- One big pin file: too long to read.

## R6. Choosing a name in a blank (the picker)

**Decision**: `editor/workshop/picker.js` is a fresh bottom sheet (a `<dialog>`). It lists `Editor.refs` entities of the wanted kind, most recently used first (an in-memory list for the session), with a filter box, then **New…**. Each row shows how many places use the thing (from the entity's `uses`), and an expand button lists those places in plain words ("Given in Market · Checked in Gate") before the author chooses. This is what constitution Principle II asks: "show where each thing is used before a choice is confirmed". The seeker dialog used to do this, and it is not reused. **New…** asks for the name in the same sheet. It then creates the document straight away (path from R7) as part of the same undoable change as the pin edit (`Editor.app.together`), and the board shows the new card with a "new" mark until it has text.

**Rationale**: the name is the only thing a card cannot exist without, so asking for it first removes the need for a draft. The spec's "marked unfinished until it is named" becomes "created named, marked new until written". The spec is updated to match (FR-035).

**Rejected**: reusing `Editor.seek`, which is the advanced editor's seeker dialog (a screen, R2).

## R7. New cards, paths and drafts

**Decision**:
- **+ New card** asks the kind, then the name (one sheet, two taps and typing). The document is created on **Done**, never before, so Workshop mode never writes drafts.
- **Path**: `<folder>/<slug>.md`. The folder is the one most used by documents of that kind already in the game. Without one, it is the default for the kind: `places/`, `scenes/`, `items/`, `stats/`, `lore/`, `lists/`, `pages/`. The slug comes from the name (`Editor.flows.slugOf`'s rule, moved to `Editor.slugOf` in `editor/schema.js`, which loads early, so that both modes share one rule without Workshop depending on the flow runner. `Editor.flows.slugOf` stays as an alias). A taken path gets `-2`, `-3`, and so on.
- **Drafts made in the advanced editor** appear on the board as unfinished cards. Tapping one switches to the advanced editor and resumes its flow there.

**Rationale**: FR-032 (no wizards), Principle V (drafts only where a flow is unfinished), and file names that follow the author's own folders.

## R8. Facts: one derived snapshot for quests, health, badges and suggestions

**Decision**: `Editor.workshop.facts(index, library, problems)` is a pure function run after every check (the existing 300 ms debounce in `app.js` `changed()` → `check()`). It returns plain values, for example:

- `places` and `reachable`, `unreachable` and `deadEnds` (from `index.nodes`);
- `start` and `titled` (game card);
- `endings`, and `reachableEndings`: an `end` effect in a reachable place or scene, in a stat's `on-empty` where the stat is changed, or in an item's `on-use` where the item is given;
- `statsChanged`, `statsNever`, `itemsGiven`, `itemsNever`, `loreTaught`, `loreNever` (from entity `uses` and warnings);
- `scenesWithChoice`: scenes with two or more actions whose effect summaries differ in the stats or items they change, the places they go to, or in ending;
- `lockedPlaces` and `meetableLocks`: an `access` condition where every check names something obtainable. An item must be given, a flag set, lore taught, a stat changed or its start meeting the bound, and a visited place reachable;
- `secretPlaces`, `flagsSet`, `flagsChecked`, `branches`, `draws`, `unlocks`, `problems`.

Health checks, quest conditions, badge conditions and suggestions are each a small predicate over `facts`.

**Rationale**: one place reads the index (Principle III). Predicates stay one line and testable on `game-example/` and `tests/broken/`. "Can be met" and "reachable ending" are approximations on what the files say, not a full play simulation. That is enough for teaching, and it is stated in the plain-words reasons.

**Rejected**: running seeded play-throughs to prove reachability, which is too slow to do after every change. The tests already do this for sample games.

## R9. Game health as a percentage

**Decision**: these are the checks, in order. Each returns `pass`, `fail` or `na`, plus `docs` and a sentence:

| Check | `na` when |
|---|---|
| has a start | never |
| all places reachable | no places |
| no dead ends | no places |
| a reachable ending | never (from the first place on) |
| stats changed | no stats |
| items obtainable | no items |
| lore learnable | no lore |
| no problems | never |

The percentage is `round(100 × pass / (pass + fail))`. Before the game has a place, no percentage is shown, only the beginning message (FR-022).

**Rationale**: the clarification (percentage, equal weights), and it is simple to explain in the meter's list.

## R10. Quests and guidance

**Decision**: `editor/workshop/quests.js` holds the chapter (8 entries) and the suggestion rules. A quest is data:

```
{ id, chapter: 1, aim, teaches, explain, steps: [{ say, target, sample }], done(facts), unlocks: [tool], tryAt(facts) }
```

- **Guidance** (`coach.js`) shows the current step as a bubble on the sticky note and outlines the control named by `target`. Controls carry `data-coach="new-card"`, `data-coach="pin:leads-to"`, `data-coach="card:place"` and so on. It never moves focus by itself, and it never blocks taps elsewhere.
- **Sample text** is a button in the step ("Use: *A lamp-lit square…*") that fills the focused field. The samples are written fresh for this feature, in a neutral lamplight theme, unrelated to Games/.
- **The current quest** is the first chapter quest not done and not skipped in this profile. Skipped quests are the ones in `profile.skipped`.
- **Lent tools**: while a quest is current or started, `tools.offered(profile, quest)` adds the quest's `unlocks` and `uses` to the unlocked set. Without this, quest 4 could not ask for an item before items are unlocked. A quest's `uses` lists the tools its steps need that it does not teach.
- **Teaching quests** for the three later tools: `t-lore` (teach the player a lore entry: done when a lore entry is taught by a result), `t-secret` (a place hidden until something is true: done when `secretPlaces` is not empty), `t-flags` (remember something and check it later: done when a flag is both set and checked). **Show me** opens these, and suggestions use them for locked tools.
- **Suggestions** come after the chapter: at most 3, health gaps first, then unused things (`statsNever`, `itemsNever`, `loreNever`), then tools still locked, each with its teaching quest. **Not now** hides a suggestion, in memory, until the facts it reads change (its key plus a fingerprint of those facts).

**Rationale**: quests as data keep them easy to read and to add (Principle I). `done(facts)` makes them follow the files whichever editor made the change (FR-015).

## R11. Author profile

**Decision**: `editor/workshop/profile.js`, one `localStorage` entry, `editor-profile`. Its value:

```
{ v: 1, unlocked: [tool], questsDone: [id], skipped: [id], badges: { id: { game, date } }, mode: "workshop"|"advanced", view: "board"|"stack" }
```

- **Rank** is derived: the length of `questsDone`, and the count of suggestion quests in it.
- **Two tabs**: a `storage` event listener merges changes from the other tab.
- **When storage is refused**, the profile lives in memory and the author is told once, in the same way as drafts.
- **Start over** removes the entry. **Unlock everything** adds every tool.

**Constitution**: v1.3.0's author-profile list names "tools unlocked, badges earned, last mode, board/stack choice". The rank needs **which quests the author has done or skipped** (quest ids only, no game content). A PATCH clarification (v1.3.1) adds "the quests the author has completed or skipped" to that list. It is recorded in the plan.

**Rejected**: deriving the rank from unlocked tools. "I know this" would raise the rank without doing quests, which goes against the clarification.

## R12. Mode switch, first visit and new game

**Decision**:
- After a game loads, the mode is `profile.mode`, which is `workshop` on a first visit (FR-003).
- The advanced editor's header gains one button, **Workshop**. Workshop mode's top bar has **Advanced editor**.
- The welcome screen is shared, with its buttons unchanged.
- **New game** in Workshop mode creates only `game.md` with `title: Untitled game` and no prose. Quest 1 is done when the title differs from `Untitled game` and the prose is not empty.
- **New game** in the advanced editor is unchanged.

## R13. Try it

**Decision (open document)**: when a card is flipped, it becomes the open document (`state.current`), so the existing rule "ask once before a rewrite drops a header's `#` comments" (`keepComments` in `app.js`) applies to Workshop edits as well (Principle V).

**Decision**: `Editor.app.play(path)` is the existing `play()` generalised to start at a given document, keeping its own memory store. Each quest's `tryAt(facts)` picks the document:

- the new place;
- the place where the item is given;
- the scene with the choice;
- the locked place (play starts inside it, and the player is told it skipped ahead);
- the place holding the ending.

## R14. Celebrations

**Decision**: `celebrate.js` adds a stamp element over the sticky note (CSS keyframes: scale and fade in about 600 ms) and a praise line in an `aria-live="polite"` region. The badge then moves to the drawer button (a 400 ms translate). Under `prefers-reduced-motion: reduce`, there are no keyframes: the badge appears and the line is announced. Nothing is modal. It goes away after 4 s or on tap. There is no sound.

## R15. Desktop layout

**Decision**:
- **From 1024 px**: the board fills the window, the sticky note floats top-left, the health meter and badge drawer sit top-right, and a flipped card opens as a 420 px side sheet on the right so the board stays visible.
- **Below 1024 px**: the note is a collapsible strip under the top bar, and a flipped card is a full-screen sheet with **Back to the board**.

This uses the same 1024 px switch as feature 002.

## R16. Tests

**Decision**: new suites, all on `game-example/`, `tests/broken/` and games built in the test. None reads Games/.

- `workshop-layout.test.js`:
  - every document is placed exactly once;
  - the layout is the same on a second run;
  - adding a card moves at most the cards after it in its band;
  - strings equal `index.links` kinds.
- `pins.test.js`:
  - reading then writing every `game-example` document through its pins, without edits, leaves it byte-identical;
  - each pin's edit gives the expected header;
  - the unclaimed rest becomes Advanced pins and stays untouched after other edits;
  - simple and non-simple conditions are told apart.
- `facts.test.js`:
  - `game-example` health is 100%;
  - each `tests/broken` case fails the expected check;
  - each badge predicate is tested;
  - the chapter is built step by step in a fresh game, and each quest turns done at the right step.
- `profile.test.js`: storage fallback, merge across tabs, Start over, Unlock everything, rank.
- `workshop-ui.test.js`, through `editorPage()`:
  - at 360 × 640: no sideways scroll, every control 44 × 44, card flip, Stack;
  - from 1024 px: the side sheet;
  - switching modes keeps unsaved changes and undo.
- `tests/layout.test.js` keeps passing for the advanced editor.
