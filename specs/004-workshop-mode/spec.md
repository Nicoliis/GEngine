# Feature Specification: Workshop Mode

**Feature Branch**: `004-workshop-mode`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "The editor app is not inspiring enough. It feels like a chore with a countless amount of buttons that I have no idea what they do. I would like something more gamified, or a tutorial on how to use elements. Make the spec for the next editor iteration."

## Context

Features 001–003 made the editor complete: every view, a quick flow for each kind of element, and pop-ups that build conditions, calculations and steps without typing. What they did not make is an editor anyone wants to open. The first screen is a toolbar of symbols (＋ ↶ ↷ ⚠ ⋯ 🔎) and a list of file names. Nothing says what to do first, what a stat or a scene is for, or how close the game is to being playable. Authors who do not already know the engine are lost, and the one who does finds it a chore.

This feature adds **Workshop mode**, a second way into the same editor, built like a game:

- **The board.** The game is shown as a **corkboard**. Every document is an index card, marked by its kind, and a string joins the cards that lead to each other.
- **Cards you write on.** A card is edited where it lies: write on it, and pin mechanics to it. There are no forms and no wizards.
- **Quests.** Sticky notes teach one element at a time by building the author's own game. The first chapter of quests *is* the tutorial.
- **Unlocks.** Tools appear as the author learns them, so the first screen has very few buttons.
- **Game health.** A meter says how playable the game is, and each gap leads to where it can be fixed.
- **Achievements.** Badges celebrate milestones quietly.

The current editor stays as it is, as the **advanced editor**, one switch away in both directions. Both work on the same open game.

Constitution v1.3.1 applies: phones first (360 CSS px wide, 44 px targets, nothing hover-only), files are the source of truth, and the editor reuses the engine's reader, checker and run logic. The author profile kept in the browser is allowed by Principle V's "Author profile" exception, added in v1.3.0 for this feature.

## Clarifications

### Session 2026-12-27

- Q: Gamified editor, tutorial, or both? → A: Both. The tutorial is the first chapter of quests, and quests, health and achievements then stay as the layer over the whole game.
- Q: Who is it for? → A: The owner (knows the engine), writers with no code background, and gamers who want to mod.
- Q: What happens to the current editor and its buttons? → A: It is kept, unchanged, as the advanced editor. Workshop mode is a new mode beside it.
- Q: Which game mechanics? → A: Quests, a game health meter, achievements, and tools that unlock as the author progresses.
- Q: What look and feel? → A: A story workshop desk, specifically a corkboard: index cards pinned on a board, string between connected cards, quests as sticky notes.
- Q: Should play test be part of the loop? → A: Yes. Every quest ends with "Try it", a short play test that starts at what was just built.
- Q: Where are progress, achievements and unlocks remembered? → A: Anything about a game is worked out from its files, so nothing is stored per game. The author's rank, unlocked tools and earned badges form an author profile kept in the browser, shared by all games.
- Q: How are quests chosen? → A: A fixed first chapter (about 8 quests), then quests suggested from what the game lacks.
- Q: Whose game do the first quests build? → A: The author's own new game, from the first minute. Sample text is offered, to keep or replace.
- Q: What happens with a tool that is still locked? → A: A soft lock. It is hidden in Workshop mode, but "Show me anyway" opens the quest that teaches it, or unlocks it at once if the author says they already know it.
- Q: How lively are celebrations? → A: Warm and quiet: an ink-stamp animation, a short line of praise, the badge sliding into a drawer. Reduced motion is respected and there is no sound by default.
- Q: Language? → A: English.
- Q: The template designs in the local Games/ folder? → A: They become three starter kits (a road trip, a river crossing with sections, a court intrigue), written fresh so nothing from Games/ reaches the repository. They come in a later release.
- Q: How does the board behave on a phone? → A: The board pans and pinch-zooms, with cards big enough to tap. A "Stack" toggle shows the same cards as a vertical pile for use with one hand.
- Q: Where do card positions come from? → A: They are laid out automatically from the files. Nothing about the layout is stored.
- Q: What does opening a card do? → A: The card flips over to show what it does in plain words, plus a "How this works" tip for that kind of element. (How it is edited was settled in the clarify questions below.)
- Q: What is in the first release? → A: The board and the Workshop mode shell, the first chapter of quests, the health meter, achievements, the author profile and soft-locked tools. Starter kits come later.
- Q: How should the Game health meter show its value? → A: As a percentage, made from the checks that apply.
- Q: Should authors see a level, or only which tools are unlocked? → A: A named writer's rank that grows with quests done (Apprentice → Journeyman → Storyteller → Loremaster), shown in the profile. There are no XP numbers.
- Q: Should Workshop mode build on today's quick flows? → A: No. Today's flows are not good, so they are not a base. Workshop mode designs all its editing fresh and reuses none of the current editor's editing screens (summary, quick flows, condition, steps or calculation pop-ups). Those stay only in the advanced editor. (This also settles locked steps: a card only ever offers pins for tools that are unlocked.)
- Q: If not the quick flows, how are cards made and edited? → A: On the card itself. A new card opens as a blank index card where the author writes its name and text. Mechanics are added as small pins on the card (+ Gives an item, + Costs coin, + Locked until…), and each card offers only pins for unlocked tools. There is no step-by-step wizard.
- Q: How much of the engine must the pins cover in this release? → A: The common cases that the quests and suggestions teach. Anything a card holds that no pin can show appears as a sealed "Advanced" pin, which opens the advanced editor at that spot.
- Q: When does quest 6, "A choice that matters", count as done? → A: When a scene offers at least two actions that do different things: they change different stats or items, go to different places, or end differently.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See my game as a corkboard (Priority: P1)

An author opens a game and lands in Workshop mode on the **board**. Every document of the game is an index card. Each card shows its name, its kind, and the start of its text (the first paragraph, cut to about 80 characters). The kind is marked by both a colour and a small symbol on the card edge: place, scene, item, stat, lore, list, page, and the game card itself. A **string** joins cards that lead to each other:

- **Two-way and one-way paths**: places that are adjacent, and one-way exits (with an arrow).
- **Choices**: a scene and the documents it offers as choices.
- **Where play starts**: the game card and its opening scene or place.
- **Moves**: an action that sends the player somewhere.
- **Draws**: a draw from a bag, shown as a dashed string to a pile of that bag's cards.

Cards are laid out automatically. The game card sits at the top, then where play starts, and connected places sit near each other. On a phone the board can be dragged and pinch-zoomed. A **Stack** toggle shows the same cards as a vertical pile, each card listing its strings as chips ("leads to Market, Road"). Tapping a card **flips** it over to its writing side (User Story 2). A switch, **Advanced editor**, opens the same game, at the same document, in the current editor. **Workshop** brings the author back.

**Why this priority**: the board is the new home screen. It replaces the list of file names and the toolbar of symbols with something an author understands at a glance, and every other story is shown on it.

**Independent Test**: open `game-example/` on a 360 px wide touch screen. Check that every document appears as a card, that the strings match the paths of the example game, that the board pans and zooms, that Stack shows the same cards, and that tapping "Bread" flips it to its writing side.

**Acceptance Scenarios**:

1. **Given** a game is open, **When** the board is shown, **Then** every document appears exactly once as a card, its kind can be told without relying on colour alone, and unfinished elements (drafts) appear as cards marked unfinished.
2. **Given** two places are adjacent, **When** the board is shown, **Then** one string joins them. A one-way exit shows an arrow, and a draw from a bag shows a dashed string to the bag's pile.
3. **Given** the same files, **When** the board is opened twice, **Then** the cards are in the same places. **Given** one card is added, **Then** most other cards keep their places.
4. **Given** a phone held upright, **When** the author drags or pinches the board, **Then** it pans and zooms without scrolling the page. Every card and control can be tapped (44 px at the default zoom), and a **Fit** control shows the whole board.
5. **Given** the board, **When** the author turns on Stack, **Then** the same cards are listed vertically, grouped by kind, with their strings as tappable chips. The choice is remembered.
6. **Given** a card, **When** the author taps it, **Then** it flips to its writing side (User Story 2), and flipping it back shows the board again with the change already on the card.
7. **Given** unsaved changes in Workshop mode, **When** the author switches to the advanced editor and back, **Then** the changes, the undo history and the document being looked at are kept in both directions.
8. **Given** a document with problems, **When** the board is shown, **Then** its card carries a problem mark, and tapping the mark goes to the cause.

---

### User Story 2 - Write on a card (Priority: P1)

Making and changing things happens **on the card**, not in a form or a wizard. **+ New card** asks only the kind (from the unlocked kinds) and the name, then pins a blank index card to the board, flipped to its **writing side**:

- **The name**, written on the top line of the card.
- **The text**, the prose the player reads, written straight onto the card below the name.
- **Pins**, the mechanics, shown as short sentences pinned to the card, each with blanks to tap: *Leads to* [Market]. *Locked until* [the player carries] [Pass], *saying* [The warden wants a pass.]. *Player can* [Eat the bread]: [add] [3] [Food]. *Used up when used.* *Ends the story:* [You light the lamp.].
- **+ Pin**, which lists only the pins that fit this kind of card and are unlocked, each with one line saying what it does.
- **How this works**, a short tip for this kind of card, with one example.

A blank that names something (a place, an item, a stat) offers the game's own names, recent ones first, each with how many places use it (tap to see them before choosing), plus *New…*. Choosing *New…* asks only the new thing's name, there in the blank, and pins a new card of that kind to the board, marked *new* until it is written.

Each change on a card is one undoable change and shows on the board, in health and in quests straight away. Pins cover the common cases (see FR-033). Whatever a card holds that no pin can show is kept exactly as it is and shown as a sealed **Advanced** pin, with a short plain description where possible. Tapping it opens the advanced editor at that spot.

**Why this priority**: it replaces today's quick flows, which are not a good base, and it is what every quest asks the author to do. Without it, the board could only be looked at.

**Independent Test**: on a 360 px wide touch screen, in a new game, make a place called Market, write its text, and pin *Leads to* a new place, *Road*. Then open `game-example/` and pin *Player can* [Buy bread]: [take away] [2] [Coin], [give] [Bread] to the market. Check that each file holds what the engine expects, that play test offers the action, and that documents not touched are saved byte for byte.

**Acceptance Scenarios**:

1. **Given** the board, **When** the author taps **+ New card** and picks a kind, and types its name, **Then** a card of that kind appears flipped to its writing side, with the cursor in its text.
2. **Given** a card's writing side, **When** the author taps **+ Pin**, **Then** only pins that fit this kind and are unlocked are listed, each with a one-line explanation, and no internal key name is the main label.
3. **Given** a pin with a blank that names something, **When** the author taps the blank, **Then** the game's names of that kind are offered, plus *New…*, without typing.
4. **Given** a card that holds something no pin can show (a draw from a bag, a branch, an xor condition), **When** the card is flipped, **Then** it shows as an Advanced pin. **When** any other pin is changed, **Then** that part of the file keeps its meaning.
5. **Given** a change on a card, **When** the author taps undo, **Then** exactly that change is undone, and the card, board, health and quests follow.
6. **Given** a card whose header cannot be read, **When** it is tapped, **Then** it opens in the advanced editor's Text view at the problem, and its text is kept exactly as typed.

---

### User Story 3 - Build my first game through quests (Priority: P1)

An author starts a **new game** in Workshop mode. A sticky note says **Quest 1 of 8**, and each quest builds the author's own game. Each quest:

- **Says what it is for**, in one sentence about the player ("Give the player somewhere to stand").
- **Teaches the element** it needs: what it is, and why a game wants one.
- **Guides the writing on the card**: which card to make, what to write, which pin to add, with sample text that can be kept or replaced. The author does all the editing; the quest only points the way.
- **Ticks itself off** as soon as the game's files do what was asked, whichever editor made the change.
- **Ends with Try it**: a short play test that starts at what was just built.

The first chapter:

| # | Quest | Teaches | The files must… |
|---|---|---|---|
| 1 | **The first page**: name your game and write its opening | the game card, opening text | have a title and opening prose in the game document |
| 2 | **Somewhere to stand** | places, where play starts | have a place that is where play starts |
| 3 | **A road out** | a second place, paths | have two places joined by a path, both reachable |
| 4 | **Something to carry** | items, giving an item | have an item that something in the game gives |
| 5 | **Something to watch** | stats, changing a stat | have a stat that something in the game changes (for example, eating the item) |
| 6 | **A choice that matters** | scenes, actions | have a scene offering at least two actions that do different things (change different stats or items, go to different places, or end differently) |
| 7 | **A locked door** | conditions, access | have a place that can only be entered under a condition the player can meet in play |
| 8 | **The end** | endings | have an ending the player can reach |

After the eighth quest the chapter is complete. A short summary shows what the author built, and the author is told that quests will now come from what the game needs (User Story 7).

**Why this priority**: it answers the request directly ("a tutorial on how to use elements"), and it is what makes the editor feel like a game rather than a form.

**Independent Test**: on a phone, start a new game and finish all eight quests using only the quest steps and sample text, then play the game from the start to its ending. Check that each quest ticked itself off at the right moment, that every Try it started where the quest said, and that the saved folder loads in the player with zero problems.

**Acceptance Scenarios**:

1. **Given** a new game in Workshop mode, **When** it opens, **Then** quest 1 is shown as a sticky note with **Start**, and the board holds only the game card.
2. **Given** a quest in progress, **When** the author follows its steps, **Then** each step highlights the card or control it is about, and offers sample text the author can keep, change or replace.
3. **Given** a quest's condition becomes true (in Workshop mode, in the advanced editor, or because the file was edited by hand and reloaded), **When** the board updates, **Then** the quest is stamped done and **Try it** is offered.
4. **Given** a quest is done, **When** the author taps **Try it**, **Then** play test starts at the thing just built (the new place, the place where the item is given, the scene with the choice, the locked door) with its own saves. Closing it returns to the board, with the next quest showing.
5. **Given** a quest, **When** the author taps **Skip, I know this**, **Then** the next quest is shown and the tools this quest teaches are unlocked (User Story 4).
6. **Given** a quest whose condition later stops being true (the item was deleted), **When** the board updates, **Then** the quest shows as undone again, with a plain-words reason. Tools already unlocked stay unlocked.
7. **Given** an existing game opened in Workshop mode, **When** the quests are worked out, **Then** quests that the files already satisfy show as done. A game that already satisfies all eight shows the chapter as complete.

---

### User Story 4 - Few buttons at first, more as I learn (Priority: P2)

Workshop mode starts with very few actions: make a card of an unlocked kind, write, connect, play. The **author profile** remembers what the author has unlocked, and shows a **writer's rank** that grows with quests done: *Apprentice* (0–2), *Journeyman* (3–5), *Storyteller* (6–8, the first chapter complete), *Loremaster* (8 or more quests and 5 suggested quests). There are no points or XP numbers, and the rank never locks anything by itself. The first-chapter quests unlock tools in order:

| Unlocked by | Tools |
|---|---|
| (from the start) | the game card, places, plain pages, paths between places, writing text, play test |
| Quest 4 | items, giving and taking items, things the player can do in a place (*Player can…*, *On entering…*) |
| Quest 5 | stats, changing stats |
| Quest 6 | scenes, leaving a scene |
| Quest 7 | simple conditions on pins (*Locked until…*, *Only if…*) and the message shown while locked |
| Quest 8 | endings |
| Teaching quests (after the chapter) | lore and the journal, secret places, flags (remembering and forgetting) |

**A quest in progress lends its tools.** While a quest is current or started, the tools it teaches and the tools its steps use are offered as if unlocked, marked "new to you". They stay unlocked once the quest is done or skipped. Without this, a quest could not ask for an item before items are unlocked.

Lists, draws from bags, remembered values, unlocks across runs, every-turn steps, sections, theme and labels have no pins in this release. They are made in the advanced editor, and on a card they appear as Advanced pins.

A locked tool is hidden from the kinds of card and the pins Workshop mode offers. Where it would have been there is one **More tools…** entry. It lists the locked tools by name with one line each, and every tool has **Show me** (opens the quest that teaches it) and **I know this** (unlocks it now). The profile also has **Unlock everything** and **Start over**.

Locks never hide anything that already exists. A card, a step or a condition that uses a locked tool is shown and can be edited as usual. Locks only decide what is offered for making something new. The advanced editor is never locked.

**Why this priority**: it is what removes the "countless buttons" for new authors. It sits after the board and quests because those must exist first for the locks to point to.

**Independent Test**: with a fresh profile, open a new game. Check that only the tools of the first row are offered. Finish quest 4 and check that items appear. In a fresh profile, choose **I know this** on stats and check that stats appear at once without doing quest 5. Open `game-example/` with a fresh profile and check that every card is shown, and that everything on it is either a pin that can be edited or an Advanced pin, even where it uses locked tools.

**Acceptance Scenarios**:

1. **Given** a fresh profile, **When** Workshop mode opens, **Then** the action to make something new offers only the game card, places and plain pages (plus whatever the quest in progress lends), and **More tools…**.
2. **Given** a locked tool, **When** the author picks **Show me** under More tools…, **Then** the quest that teaches it starts. **When** the author picks **I know this**, **Then** the tool is unlocked at once and stays unlocked in every game.
3. **Given** a document that uses a locked tool, **When** its card is flipped, **Then** that part is shown and editable, with a small "new to you" mark and its How this works tip.
4. **Given** any profile, **When** the author switches to the advanced editor, **Then** every tool is available there, as today.
5. **Given** the profile menu, **When** the author picks **Start over**, **Then** after a confirmation the rank, unlocks and badges are cleared. No game file changes.

---

### User Story 5 - Know how playable my game is (Priority: P2)

The board shows one **Game health** meter, worked out from the files, as a percentage: the share of the checks that apply which pass, each check weighing the same. The checks are each passed, failed or not applicable:

- Play has a starting point.
- Every place and scene can be reached from the start.
- No dead ends: from every place the player can go on or reach an ending.
- There is at least one ending the player can reach.
- Every stat is changed by something, and every item can be obtained.
- Every lore entry can be learned.
- There are no problems.

Tapping the meter lists the checks in plain words ("2 places cannot be reached: Hollow, Clearing"). Each failed check leads to the card or the spot that causes it. The meter rises and falls as the author edits, without saving or refreshing.

**Why this priority**: it gives every author, beginner or expert, a single sense of progress and the next useful thing to do, and it reuses what the editor already finds (problems, paths, uses).

**Independent Test**: open `game-example/` and check the meter reads 100%. Delete the only path to a place and check the meter drops, that the check names that place, and that tapping it opens the card. Undo, and check it reads 100% again.

**Acceptance Scenarios**:

1. **Given** `game-example/`, **When** it opens, **Then** every health check passes.
2. **Given** a game, **When** a change makes a check fail, **Then** the meter updates at once, and the failed check names what is wrong, where, and what to do.
3. **Given** a failed check, **When** the author taps it, **Then** the board centres on and highlights the card concerned, or opens it at the spot.
4. **Given** a check that does not apply (no lore in the game), **When** the meter is shown, **Then** that check neither raises nor lowers the meter and is listed as "not used yet".
5. **Given** a new game with only the game card, **When** the meter is shown, **Then** it shows no percentage yet and reads as a beginning, not a failure ("A first page. Add a place to stand in."), and its first gap points to the current quest. The percentage appears once the game has a place.

---

### User Story 6 - Earn badges for milestones (Priority: P3)

Milestones earn **badges**, worked out from the game's files. Examples: *First place*, *First string* (two places joined), *First branch* (a step with an otherwise), *Locked door*, *A secret place* (a place hidden until something is true), *Three endings*, *Lore keeper* (five lore entries), *A roll of the dice* (something random), *Never forget* (an unlock that lasts across runs), *Clean desk* (ten or more documents and no problems). The first time a badge is earned, the editor celebrates quietly: an ink stamp lands on the sticky note, a short line of praise appears, and the badge slides into the **badge drawer**. The drawer shows earned badges (with the game they were first earned in) and unearned ones as outlines with a one-line hint.

Badges never block or unlock anything. They are kept in the author profile, so a badge once earned stays earned even if the game later changes.

**Why this priority**: it adds delight and a reason to explore advanced elements, but nothing depends on it.

**Independent Test**: with a fresh profile, in a new game, join two places and check that *First string* is stamped, with the animation, and appears in the drawer. Delete the path and check that the badge stays. With reduced motion turned on in the system, check that the badge appears without movement.

**Acceptance Scenarios**:

1. **Given** a change makes the files meet a badge for the first time for this author, **When** the board updates, **Then** the stamp animation and line of praise appear once. They do not cover or block what the author is doing, and they go away by themselves or with a tap.
2. **Given** the system asks for reduced motion, **When** a badge is earned, **Then** it is shown without animation.
3. **Given** a badge already earned, **When** the files stop meeting it, **Then** it stays in the drawer.
4. **Given** the drawer, **When** the author opens it, **Then** every badge is listed, earned or not, each with a text name and hint (not an icon alone).

---

### User Story 7 - Get the next quest from what my game needs (Priority: P3)

Once the first chapter is complete (done or skipped), the sticky note shows **suggested quests** worked out from the game:

- **From health gaps**: "Hollow cannot be reached: lead a path to it."
- **From things not used yet**: "Nothing ever changes Coin: make something cost coin." "Nobody gives the Lantern."
- **From tools still locked**: "Teach the player a secret: lore and the journal."

There are at most three suggestions at a time, each with a sentence, the element it teaches, and **Start** or **Not now**. A suggestion that teaches a locked tool unlocks it when done, like a chapter quest.

**Why this priority**: it keeps the loop going after the tutorial. A simple version built on health gaps and locked tools is enough for this release. Richer suggestions can grow later.

**Independent Test**: finish the first chapter in a new game, then add a stat that nothing changes. Check that a suggestion names it, that following it ticks it off, and that "Not now" hides it until the game changes again.

**Acceptance Scenarios**:

1. **Given** the chapter is complete, **When** the game has gaps or locked tools remain, **Then** up to three suggestions are shown, health gaps first.
2. **Given** a suggestion, **When** the author picks **Not now**, **Then** it is hidden until the files change in a way that affects it.
3. **Given** a game with no gaps and every tool unlocked, **When** the note is shown, **Then** it says so warmly and offers play test.

---

### Edge Cases

- **A large game (200 documents)**: the board stays responsive. Stack is the default when cards would be too small to tap at Fit zoom on a phone.
- **A game with no paths at all** (only lists and lore): cards are grouped by kind on the board, with no strings.
- **A card with many strings** (a hub place): strings stay readable. Tapping a card highlights its own strings and dims the rest.
- **A header that cannot be read**: the card shows a problem mark and opens the advanced editor's Text view at the problem, as today. Its text is kept exactly as typed.
- **Names written as `{{…}}`** (a path decided during play): no string is drawn, because the target cannot be known from the files. The pin that holds it is an Advanced pin.
- **Two documents with the same name in different folders**: both cards show their folder.
- **A quest's sample text left as it is**: the quest still counts. The author is never forced to write before moving on.
- **A Try it whose starting point is not reachable yet** (for example the place behind the locked door): play test starts there directly, and says it skipped ahead.
- **The author edits a file by hand and reloads**: quests, health and badges are worked out again from the files.
- **The browser forgets the profile** (cleared site data, another browser): Workshop mode starts as for a new author. No game is affected, and **I know this** or **Unlock everything** restore the tools in one tap.
- **The same author in two tabs**: the profile is shared. An unlock or badge earned in one tab shows in the other the next time it updates.
- **A card holding something no pin can show**: it is kept exactly as written and shown as an Advanced pin. Quests, health and badges still read it from the file.
- **A draft card**: it is shown, marked unfinished. It never counts for quests, health or badges, and never takes part in play test.

## Requirements *(mandatory)*

### Functional Requirements

**Workshop mode and switching**

- **FR-001**: The editor MUST offer two modes on the same open game: Workshop mode (this feature) and the advanced editor (the current editor, unchanged in what it can do).
- **FR-002**: The author MUST be able to switch between the modes at any time with one visible control. Unsaved changes, undo history, unfinished elements and the document in view MUST carry over.
- **FR-003**: On an author's first visit the editor MUST open in Workshop mode. Later visits MUST open in the mode used last.
- **FR-004**: Saving, opening a folder or ZIP, starting a new game, undo and redo, and play test MUST behave in Workshop mode as in the advanced editor. Workshop mode MUST NOT write anything to a game's files that the advanced editor would not.

**The board**

- **FR-005**: The board MUST show every document of the open game as one card with its name, its kind (marked by colour and a symbol or word) and the start of its text. Drafts MUST be marked unfinished. Documents with problems MUST carry a problem mark.
- **FR-006**: The board MUST draw strings for the paths the editor already knows: adjacent places (two-way), exits (one-way, with an arrow), entrances, choices, where play starts, moves to a place or scene, and draws from a bag (dashed, to a pile of the bag's cards).
- **FR-007**: Card positions MUST be worked out from the files alone. The same files MUST give the same layout, adding or removing one card MUST move only the cards after it in its own row or column, and nothing about the layout MUST be stored.
- **FR-008**: The board MUST pan and zoom by touch (drag, pinch) and by mouse and keyboard. It MUST have a control that fits the whole board on screen, and MUST NOT scroll the page sideways.
- **FR-009**: A Stack view MUST list the same cards vertically, grouped by kind, with each card's strings as tappable chips. The author's choice between board and Stack MUST be remembered.
- **FR-010**: Tapping a card MUST flip it to its writing side (FR-032 to FR-036). A **How this works** tip MUST explain that kind of element in two or three plain sentences, with one example.
- **FR-011**: From a card the author MUST be able to play test from that document, rename it, delete it (with the same confirmation as today) and open it in the advanced editor.
- **FR-012**: Tapping a card MUST highlight its own strings and the cards at their ends.

**Writing on cards**

- **FR-032**: Workshop mode MUST let the author make and change documents only on the cards: name and text written on the card, and mechanics as pins. It MUST NOT reuse the current editor's editing screens (summary, quick flows, condition, calculation or steps pop-ups), and MUST NOT have step-by-step wizards. **+ New card** asks only the kind and the name.
- **FR-033**: Pins MUST cover, for the kinds unlocked: the game's title, opening text and where play starts; paths (two-way and one-way); things that happen on entering or on first entering; actions the player can take, with a label, an optional simple condition and a list of results; the results *say*, *give*, *take*, *add to* or *take from* a stat, *set* a stat, *set* or *clear* a flag, *go to*, *leave the scene* and *end the story*; locks on places with the message shown while locked; secret places; items used up or kept, what using them does and when they can be used; a stat's start, lowest, highest and display, and what happens when it runs out; lore learned by a result. A simple condition is one or more of these joined by *and*: carries an item (optionally a number of them), a stat compared with a number, a flag set or not, knows a lore entry, has visited a place.
- **FR-034**: Anything a card holds that no pin can show MUST be kept exactly as written and shown as a sealed Advanced pin that opens the advanced editor at that spot. Changing another pin MUST NOT change its meaning.
- **FR-035**: A blank that names something MUST offer the game's names of that kind, recent first, each showing how many places use it and able to list those places before it is chosen (constitution Principle II), plus *New…*, which asks only the name and pins a new card of that kind, marked *new* until it has text or pins. Workshop mode creates a document only once it has a name, so it never makes drafts.
- **FR-036**: Every change on a card MUST be one undoable change and MUST follow the file rules of the constitution (a header is rewritten only when one of its values changes, unknown attributes are kept).

**Quests**

- **FR-013**: Workshop mode MUST show the current quest as a sticky note on the board, with its number, its one-sentence aim, **Start** and **Skip, I know this**.
- **FR-014**: The first chapter MUST hold the eight quests in User Story 3, in that order, each with an explanation of the element it teaches, guided steps that highlight what to tap, and sample text the author can keep, change or replace.
- **FR-015**: A quest MUST count as done exactly when the game's files meet its condition, whichever editor or hand edit made them so. Whether a quest is done MUST be worked out from the files and MUST NOT be stored per game.
- **FR-016**: A finished quest MUST offer **Try it**, a play test that starts at what the quest built, with play test's own saves. Closing it MUST return to the board.
- **FR-017**: After the first chapter, the note MUST show up to three suggested quests worked out from health gaps, things not used yet, and tools still locked, with **Start** and **Not now**. **Not now** MUST hide a suggestion until the files change in a way that affects it.

**Tools and the author profile**

- **FR-018**: The editor MUST keep an author profile in the browser, shared by all games: the writer's rank (worked out from the number of quests done), unlocked tools, badges earned (with the game and date first earned), the last mode used, and the board or Stack choice. It MUST hold no game content.
- **FR-019**: Workshop mode MUST offer, for making something new, only the tools the profile has unlocked, following the table in User Story 4, plus the tools lent by the quest in progress (User Story 4), plus one **More tools…** entry. That entry MUST list each locked tool with one line, **Show me** and **I know this**.
- **FR-020**: Doing or skipping a quest MUST unlock the tools it teaches. **I know this** MUST unlock a tool at once. The profile MUST offer **Unlock everything** and **Start over** (with confirmation). None of these MUST change any game file.
- **FR-021**: Locks MUST NOT hide or prevent editing anything that already exists in a game. They MUST NOT apply in the advanced editor.

**Game health**

- **FR-022**: Workshop mode MUST show one Game health meter, as a percentage of the checks that apply which pass (each check weighing the same), built from the named checks in User Story 5. A game with no place yet MUST show a beginning message instead of a percentage. It MUST be worked out from the files using the engine's checker and the editor's existing knowledge of paths and uses, never a second copy of them.
- **FR-023**: Each failed check MUST say what, where and what to do, in plain words, and MUST lead to the card or spot concerned. Checks that do not apply MUST be shown as "not used yet" and MUST NOT count.
- **FR-024**: The meter MUST update after every change without saving or a manual refresh.

**Achievements and celebration**

- **FR-025**: Badges MUST be worked out from the game's files. The first time an author's game meets a badge, it MUST be added to the profile and celebrated once. A badge once earned MUST stay earned.
- **FR-026**: Celebrations MUST be short and quiet (a stamp, a line of praise, a slide into the drawer). They MUST NOT block input or cover the control in use, MUST play no sound by default, and MUST be shown without motion when the system asks for reduced motion.
- **FR-027**: A badge drawer MUST list every badge, earned and not, each with a text name and a one-line hint.

**Experience rules**

- **FR-028**: Every screen of Workshop mode MUST work on a 360 CSS px wide touch screen with no sideways page scroll, with targets of at least 44 × 44 CSS px, and with nothing reachable only by hover, right-click or a keyboard shortcut.
- **FR-029**: Every control MUST have a visible text label or an accessible name, and MUST be usable by keyboard with a visible focus state. Kinds, problems, locks and health MUST NOT be told by colour alone.
- **FR-030**: All text in Workshop mode MUST be in plain English and MUST NOT use internal key names (`on-use`, `adjacent`) as the main label. The key MAY be shown as a secondary hint.
- **FR-031**: GUIDE.md MUST describe Workshop mode, quests, health, badges, the profile and how to switch modes, in the same change.

### Key Entities

- **Card**: one document as shown on the board. It has the document, its kind, its position (worked out), its marks (unfinished, problem, new to you), and its strings.
- **String**: a path between two cards. It has the two ends, a kind (two-way, one-way, entrance, choice, start, move, draw) and the place in the files that makes it.
- **Quest**: a goal with an aim sentence, the element it teaches, guided steps, sample text, a condition on the game's files, the tools it unlocks, and where its Try it starts. It belongs either to the first chapter or to the suggestions.
- **Health check**: a named test on the game's files. Its result is passed, failed or not applicable, with the documents concerned.
- **Badge**: a named milestone with a hint and a condition on the game's files.
- **Author profile**: per author, in the browser. It holds the writer's rank, quests done, unlocked tools, earned badges (with game and date), the last mode and the last view. It holds no game content.
- **Pin**: one mechanic shown on a card as a short sentence with blanks: what it says, which part of the file it stands for, and whether it can be edited (a normal pin) or only opened in the advanced editor (an Advanced pin).
- **Tool**: a kind of element, step or condition that Workshop mode can offer for making something new, with its one-line description and the quest that teaches it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A writer who has never used the engine finishes the first chapter on a phone, without opening the guide, and ends with a game that plays from start to an ending. Target: under 30 minutes.
- **SC-002**: With a fresh profile, the first Workshop screen offers at most 6 actions (controls visible without opening a menu, not counting the quest note and the board's own Fit and zoom), against the 15 or more visible controls of the current editor's first screen and toolbar.
- **SC-003**: Every document of `game-example/` appears on the board, and every path of the example game appears as a string, with none missing and none invented.
- **SC-004**: A change made in either mode shows in the other mode, on the board, in the health meter, and in quest and badge status, within one second, for games of up to 200 documents.
- **SC-005**: Saving a game after any session that used only Workshop mode leaves untouched documents byte for byte as they were, as the round-trip check already requires.
- **SC-006**: Every failed health check leads to the document it is about in one tap.
- **SC-007**: Every screen of Workshop mode passes at 360 CSS px wide: no sideways page scroll, every target at least 44 × 44 px, every action reachable by touch alone.
- **SC-008**: The owner, an author who knows the engine, can unlock every tool in one action, and reports that Workshop mode is quicker for everyday changes than the current editor.

## Assumptions

- Workshop mode is the default for authors arriving for the first time. The advanced editor keeps every current feature and is not redesigned here.
- Quests, health and badges are always worked out from the files and the editor's existing index of references. The only new stored state is the author profile and the board or Stack choice, both in the browser.
- "Try it" uses the existing play test ("Play from this document") with its own saves. Starting at a place that is not reachable yet is allowed and said in plain words.
- Sample text for the first chapter is written fresh for this feature, in a neutral theme. It is not taken from any game in the local `Games/` folder.
- The editor's existing knowledge of dead ends, unreachable places and unused things is enough to build the health checks. If one is missing, it is added to the shared index, not to Workshop mode alone.
- The badges listed in User Story 6 are the starting set. More can be added later without changing how badges work.
- English only. Text is kept together per screen, so translation can come later without a redesign, but no translation is made now.
- Tests and manual checks use `game-example/` and fresh games. Nothing reads or writes the local `Games/` folder.

## Dependencies

- **Constitution v1.3.1 (Principle V, "Author profile" exception)**: done on 2026-12-27. The profile holds only unlocked tools, the ids of quests done or skipped, earned badges (game title and date), the last mode and the board or Stack choice. It holds no game content, and it is never written to a game folder or ZIP.
- Reuses from features 001–003 only what is not an editing screen: unfinished elements (drafts), undo history, the index of references and the engine. None of the current editor's editing screens (summary, quick flows, pop-ups) is reused. They stay in the advanced editor.

## Out of Scope (later releases)

- **Starter kits**: three new-game skeletons based on the owner's own game patterns, written fresh so nothing from the git-ignored `Games/` folder reaches the repository:
  - a road trip with origins and random road events;
  - a river crossing with drawn sections;
  - a court intrigue with factions and regard stats.
- Richer suggested quests beyond health gaps, unused things and locked tools.
- Pins and teaching quests for lists, draws from bags, remembered values, unlocks across runs, every-turn steps, sections, theme and labels (made in the advanced editor until then).
- Moving cards by hand, or storing card positions.
- Sounds, and translation into other languages.
- Any redesign of the advanced editor.
