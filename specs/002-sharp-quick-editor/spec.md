# Feature Specification: Sharp & Quick Editor

**Feature Branch**: `002-sharp-quick-editor`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Improve the design of elements in the editor. Having so much blank space to walk, drag, move and navigate makes it feel cumbersome more than elegant. The idea is to have it SHARP & QUICK. Like: new element → is item → description → is consumable → restores 5 health, loses 2 sanity. Same with designing other aspects of the game."

## Context

Feature 001 split each document into focused views and added seekers and a map. All of that works, but building something still feels heavy:

- forms show many empty rows;
- every choice is a field to fill in;
- small steps are spread over long, scrolling pages;
- on a phone, the author spends more time moving around than deciding.

This feature makes the common paths a quick run of decisions. Each step asks one thing, offers its likely answers as options to tap, and moves on. A sentence in plain words grows as the author decides, so they always see what they are building.

Constitution v1.1.0 applies: phones and touch first, desktop close behind and fully supported.

## Clarifications

### Session 2026-12-24

- Q: When an author is going through a quick flow, how should the steps appear on screen? → A: One step fills the screen, wizard-style, with Back and Next to move between steps (chosen for mobile first).
- Q: When an author opens a document that already exists, what should they see first? → A: The summary card first, on phone and desktop alike; the detailed tabs (Header, Actions, Map, Text) are one tap away.
- Q: If an author leaves a quick flow halfway, or the page reloads, what should happen to the unfinished element? → A: It is kept in the browser, surviving reloads, until it is finished or discarded; it never reaches the game folder unfinished.
- Q: When an author creates something on the spot inside another flow (for example the stat "Sanity" while building an item), how much should the editor ask about it? → A: Nothing yet: its creation is queued behind the current flow, and its own full quick flow starts once the current one is finished.
- Q: On a step with a single answer (for example "Tool or Consumable?"), should tapping an option move straight to the next step? → A: No: every step waits for Next, so the author can change their mind before moving on.
- Q: If an author makes a change through a card or a quick flow and then regrets it, should the editor offer an Undo? → A: Yes, undo and redo for every change since the game was opened, kept while the editor is open (Ctrl+Z and Ctrl+Y on desktop).
- Q: Should the game's own settings document (`game.md`) get a summary card and a quick flow like the other documents? → A: Yes: a card, plus a short flow for its title, where play starts and every-turn effects; colours and interface words stay in the detailed views.
- Q: Should the editor keep a typed shortcut line for effects and conditions? → A: No free text to interpret: each effect or condition is a compact line of separate, deterministic parts (a word from a fixed list, then only the fields it needs, such as stat and quantity), without bloating the step.
- Q: On screens between a phone and a desktop (roughly 430 to 1024 pixels wide), should the editor use the phone layout or the desktop layout? → A: The single-column phone layout below 1024 CSS px; the three-column desktop layout from 1024 CSS px.
- Q: When a scene offers documents to choose from, should the quick flow pick a whole folder of them, individual documents, or let the author do either? → A: Either: a whole folder first ("everything in origins", which includes documents added later), with "pick them one by one" as the alternative.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build an item in a few taps (Priority: P1)

An author creates a new element and is walked through it one decision at a time, with only the options that make sense at each step:

1. **What is it?** An Item, from Place, Scene, Item, Stat, Lore, Page or List.
2. **Its name.**
3. **Its description.**
4. **Kind:** Consumable, from Tool or Consumable.
5. **When used:** `add` `Food` `5`, `take away` `Nerve` `2`. Each effect is one line of parts (Story 5): tapping a stat from the row of the game's stats starts an `add` line for it, and its quantity is adjusted with − and + buttons or typed.
6. **Done.**

At every step a summary sentence shows what has been built, for example: "*Bread* — consumable. When used: +5 Food, −2 Nerve." Optional steps can be skipped with one tap.

**Why this priority**: it is the example the author gave. Creating things is where the editor feels slowest today, and a quick flow for one type proves the pattern for all the others.

**Independent Test**: on a phone-sized screen, create a consumable item that changes two stats, without scrolling inside any step and without typing any name the game already knows. Then check that the saved file is correct, the item works in play test, and the problems list stays empty.

**Acceptance Scenarios**:

1. **Given** the example game is open, **When** the author starts a new element, **Then** the first step offers the types as large options, and nothing else.
2. **Given** the author chose Item, **When** the flow continues, **Then** it asks for the name, then the description, then the kind, offering Tool and Consumable as options.
3. **Given** the author chose Consumable, **When** the "when used" step opens, **Then** the game's stats are offered as options. Each tapped stat becomes an effect line (`add` `Food` `1`) whose quantity has − and + buttons; the word can be changed to `take away` or `set`.
4. **Given** the author added Food +5 and Nerve −2, **When** they finish, **Then** the file holds a consumable item whose use adds 5 to Food and takes 2 from Nerve, and the summary reads "When used: +5 Food, −2 Nerve".
5. **Given** the author wants a stat the game does not have yet (for example "Sanity"), **When** they type its name in the stat step, **Then** they are offered "Create the stat Sanity". Accepting adds it to the effect at once, shown as "Sanity (new)", queues its creation, and the item flow continues uninterrupted.
6. **Given** any step, **When** the author goes back, **Then** they return to the previous step with their answer kept.
7. **Given** a step is optional ("usable only if", "while carried"), **When** the author skips it, **Then** nothing is written for it.
8. **Given** the item flow queued the new stat Sanity, **When** the author finishes the item, **Then** the stat flow for Sanity starts straight away, with its name already filled in. When that finishes, the author returns to the finished item's card.

---

### User Story 2 - The same quick flow for every type of document and for actions (Priority: P1)

Every type of document gets its own short flow, and so does adding an action. The steps marked *optional* can be skipped with one tap.

- **Place**: name, then description, then connections (tap places from a list, or create a new one by name). Then, *optional*: what the player can do here (one or more quick actions) and what happens on entering.
- **Scene**: name, then description, then what it offers: documents to choose from, or actions such as "fight" or "flee". For documents, the step first offers the game's folders ("everything in origins", which also covers documents added later), then "pick them one by one" to tap individual documents (or create new ones, queued). Then, *optional*: what to remember the choice as, and what happens after any choice.
- **Stat**: name, then what it means (its info), then the starting value and the maximum (− and + buttons), then how it is shown (bar, number or hidden). Then, *optional*: what happens when it runs out.
- **Lore**: name, then text. Then, *optional*: where it is learned, by tapping a place or an action that will teach it. Teaching at a place is learning it the first time the player enters (`on-first-enter`); teaching at an action is learning it when the action is taken.
- **List** (lines to draw from at random): name, then its lines, one per field, with "+ add a line". A list opens on its compact List view from feature 001 rather than a card.
- **The game itself** (`game.md`): title, then where play starts (tap an existing place or scene, or name a new one to queue it). Then, *optional*: what happens after every decision (the same effect palette as actions). Starting a **New game** opens this flow first. Colours and interface words stay in the detailed views.
- **Action**, from inside a place or scene:
  1. the button text;
  2. *optional*: when it is offered, as a condition line starting with `needs` (a flag, a stat at least or at most a value, carrying an item, knowing lore, or having been somewhere);
  3. what it does, as effect lines (add, take away, set, give, take, teach, remember, forget, go, say, end).

**Why this priority**: the author asked for "the same with designing other aspects of the game". A flow for items only would leave every other part feeling as heavy as before.

**Independent Test**: on a phone-sized screen, create a new place connected to the village, with one action that requires a flag, takes 1 coin and gives an item, using only the quick flows. The game then loads with no problems and the action works in play test.

**Acceptance Scenarios**:

1. **Given** the author chose Place, **When** the connections step opens, **Then** existing places appear as options to tap. Typing a name that does not exist offers "Create the place *name*".
2. **Given** the author adds an action, **When** they reach "when is it offered?", **Then** the condition types appear as options. Choosing "needs a stat" offers the stats as options, then "at least" with − and + buttons.
3. **Given** the author is choosing effects, **When** they start a line with `add`, **Then** the same stat options as the item flow appear. Starting a line with `give` offers the items, plus "create an item".
4. **Given** the author chose Stat, **When** they set the start and maximum, **Then** − and + buttons and a typed value both work, and a maximum below the start is pointed out before continuing.
5. **Given** any flow, **When** the author finishes, **Then** the summary sentence of the whole document is shown, with a link to open it in its detailed views.
6. **Given** the author chose Scene and "documents to choose from", **When** they tap the folder `origins`, **Then** the scene offers everything in that folder, and its summary reads "Offers a choice of everything in origins". **When** they instead choose "pick them one by one" and tap two documents, **Then** the scene offers exactly those two.

---

### User Story 3 - Edit an existing document from its summary (Priority: P2)

Opening a document shows a compact card first: the summary sentence, split into parts the author can tap ("consumable", "+5 Food", "−2 Nerve", "connects to Market, Road"). Tapping a part opens just that step of the quick flow, already filled in. Finishing that step returns to the card. Changing one thing never means walking the whole flow again or scrolling a long form.

**Why this priority**: most work after the first draft is small corrections. Opening a short card and tapping the one part to change is what makes the editor feel sharp day to day. It builds on the flows from Stories 1–2.

**Independent Test**: open `items/bread` from the example game, change "+3 Food" to "+4 Food" from its card, and confirm that only that value changed in the file, in under 10 seconds.

**Acceptance Scenarios**:

1. **Given** an existing item, **When** it is opened, **Then** its card shows its name, kind, what it does when used, and any conditions, each part as something to tap.
2. **Given** the author taps "+3 Food", **When** the stat step opens, **Then** Food is preselected with 3, and the author can change it, remove it or add another stat.
3. **Given** a document holds things the quick flows do not cover (a nested branch, a value drawn from a bag, an author's own key), **When** its card is shown, **Then** those parts appear as plain-language lines that open the matching detailed view. They are never dropped or rewritten.
4. **Given** the author edits through the card, **When** they save, **Then** the file changes only where a value changed, and an untouched document stays byte for byte as it was.

---

### User Story 4 - A denser, calmer editor everywhere (Priority: P2)

The detailed views from feature 001 (Header, Actions, Map, seekers) are tightened to match:

- no empty rows for absent values;
- compact spacing;
- related controls side by side instead of stacked;
- options shown as tappable choices wherever a value has few possible answers;
- on a phone, one column, with the document list and the problems behind a button, so the work area fills the screen.

**Why this priority**: the quick flows cover the common paths, but authors still use the detailed views for edge cases. Leaving those as heavy as they are would undo the overall feel.

**Independent Test**: at 360 × 640, open the clearing's Actions view and its Header view, and check that there is no horizontal scrolling and every control is at least 44 px. The first action's restrictions and its first steps are visible without scrolling. On desktop, the three-column layout remains.

**Acceptance Scenarios**:

1. **Given** a phone-sized screen, **When** the editor is open on a document, **Then** the work area fills the width, and the document list and the problems list open from buttons.
2. **Given** a value with few possible answers (kind, display, "results"), **When** it is shown in a detailed view, **Then** its answers are tappable options, not a dropdown or an empty field.
3. **Given** a desktop screen, **When** the editor is open, **Then** the list, the work area and the problems are side by side as today, with tighter spacing.

---

### User Story 5 - One compact line per step, built from parts (Priority: P3)

Wherever a flow takes effects or conditions, each one is a single compact line made of separate parts, each in its own small field, and never a free text to be interpreted. The first part is the word that gives the line its meaning, picked from a fixed list. Choosing it shows only the parts that word needs:

| Word | Parts that follow | Example |
|---|---|---|
| add / take away | stat, quantity | `add` `Food` `5` |
| set | stat, value | `set` `Nerve` `3` |
| give / take | item, quantity | `give` `Bread` `1` |
| teach | lore | `teach` `The gate` |
| remember / forget | flag | `remember` `lamp-lit` |
| go | place | `go` `Market` |
| say | text | `say` `The wick catches.` |
| end | ending title and text | `end` `The lamp is lit` |
| needs (condition) | a flag; a stat, `at least` or `at most`, and a value; an item; lore; or `been` and a place | `needs` `Coin` `at least` `2` |

Each part offers the game's own names as options to tap, and the whole line reads as a sentence. There is no parsing, so a line always means exactly what its parts say. On desktop, each part can be filled from the keyboard and Tab moves to the next.

**Why this priority**: it gives every effect and condition the same small, predictable shape, which keeps steps short. It refines how Stories 1–2 lay out their effect rows, so it can come after them.

**Independent Test**: in the "when used" step, build the line `add` `Food` `5` part by part. Confirm that the line shows only the fields `add` needs, and that the file then holds `stats: { food: 5 }`.

**Acceptance Scenarios**:

1. **Given** an empty effect line, **When** the author picks the word `give`, **Then** exactly two more parts appear: an item, with the game's items as options, and a quantity, starting at 1.
2. **Given** a line `add` `Food` `5`, **When** the author changes the word to `set`, **Then** the stat part keeps Food, and the quantity becomes the value to set.
3. **Given** a part that names something the game does not have, **When** the author types a new name there, **Then** they are offered to create it, exactly as in Story 1.
4. **Given** a line with a part still empty, **When** the author presses Next, **Then** the empty part is pointed out and the step does not move on.

### Edge Cases

- **Leaving a flow halfway**: the answers given so far are kept as a draft in the browser, marked as unfinished in the document list. The draft survives reloads and switching apps. It is not written to the game folder, and not included in a downloaded ZIP, until the author finishes it. The author can resume it at the step where they left, or discard it.
- **A name already taken**: the name step says so at once and suggests a free variant.
- **Creating a referenced thing inline** (a stat, an item or a place): its own quick flow is queued behind the current one. Several can be queued from one flow, and a queued flow can queue more. They run in order, and none runs twice for the same name.
- **A document the flows cannot fully express** (hand-written, or using rare features): the card shows what it can, lists the rest as lines that open the detailed views, and never rewrites what it did not change.
- **Very long lists** (a game with 100 places): handled as FR-002 says.
- **Negative amounts and dice**: − and + buttons handle numbers, and typing accepts dice such as `1d4` or `-1d4`. The summary shows them as written: "−1d4 Food".
- **Phone keyboard covering the step**: the current step stays visible above the on-screen keyboard.
- **Header comments**: changing a value in a document whose header has `#` comments still triggers the one-time warning from feature 001.

## Requirements *(mandatory)*

### Functional Requirements

**Quick flows**

- **FR-001**: Creating a new element MUST start a quick flow whose first step offers the document types as options. Each later step MUST ask one thing, and MUST fill the work area on its own, one screen per step.
- **FR-001a**: Every step screen MUST show Back and Next (or Done on the last step), always visible at the bottom of the screen, within thumb reach on a phone. Choosing an option MUST NOT move on by itself: the chosen option is shown as selected, and the author moves on with Next, so a choice can be changed before leaving the step. On a keyboard, Enter is the same as Next. When every remaining step is optional, Done MUST be offered beside Next, finishing the flow with the optional steps left empty.
- **FR-002**: Each step MUST offer the likely answers as tappable options when there are 12 or fewer; with more, it shows a list filtered as the author types, with the most recently used first. Free typing is offered only for names, prose and numbers.
- **FR-003**: Optional steps MUST be skippable with one tap and MUST write nothing when skipped.
- **FR-004**: Every step MUST allow going back with the previous answers kept: Back returns to the previous screen with its answer selected. A progress mark (for example "3 of 6") MUST show where the author is in the flow.
- **FR-005**: A summary sentence in plain words MUST show what has been built so far, at the top of every step screen, updated after every answer.
- **FR-006**: There MUST be quick flows for Item, Place, Scene, Stat, Lore, Page, List, Action and the game itself (`game.md`), with the steps described in Stories 1–2. The flow for the game itself MUST be the first thing a **New game** shows, and its card MUST be the first view of `game.md`.
- **FR-007**: Steps that pick a stat, item, lore entry, place or flag MUST offer the game's existing ones as options, filtered as the author types. When the typed name does not exist, they MUST offer to create it. Accepting MUST use the name right away in the current step, marked "(new)", and MUST queue the new element's own quick flow without interrupting the current one. Flags need no flow; a new flag is simply used.
- **FR-007a**: When a flow finishes, the queued flows MUST start one after another in the order they were queued, each with its name already filled in. The screen MUST say what comes next ("Next: set up the stat Sanity, 1 more after this"). If the author stops before a queued flow is finished, that element MUST become a draft (FR-011). The elements that refer to it keep the reference, and until it exists the problems list reports the missing document as it does today.
- **FR-008**: Stat amounts MUST be adjustable with − and + buttons and by typing, accepting whole numbers and dice. Typing a negative amount on an `add` line (for example `-2`) MUST turn the line into `take away` with the positive amount, and the reverse.
- **FR-009**: Conditions in the action flow MUST be condition lines (FR-019) starting with `needs`: a flag, a stat at least or at most a value, carrying an item, knowing lore, or having been somewhere. The detailed view remains for anything more complex.
- **FR-010**: Finishing a flow MUST show the whole document's summary, with a way to open its detailed views.
- **FR-011**: Leaving a flow before finishing MUST keep the answers as a draft stored in the browser for that game, surviving page reloads. A draft MUST be listed as unfinished, MUST be resumable at the step where it was left, and MUST be discardable. It MUST NOT be written to the game folder or included in a ZIP until its flow is finished, and it MUST NOT take part in the problems list or play test.

**Cards for existing documents**

- **FR-012**: Opening a document MUST always show its compact card first, on phone and desktop alike, whatever tab was used last (this replaces feature 001's "open on the last view used for that type"); a list opens on its List view instead. The card shows the summary split into tappable parts. The detailed tabs (Header, Actions, Map, Text) MUST be reachable from the card in one tap. A document whose header cannot be read still opens on its Text view, as in feature 001.
- **FR-013**: Tapping a part MUST open only the step that edits it, prefilled. Finishing that step MUST return to the card.
- **FR-014**: Parts the flows cannot express MUST appear on the card as plain-language lines that open the matching detailed view. They MUST never be dropped or rewritten.

**Density and layout**

- **FR-015**: The detailed views MUST NOT show empty rows for absent optional values. Values with few possible answers MUST be shown as tappable options.
- **FR-016**: On screens narrower than 1024 CSS px (phones, tablets and narrow windows), the editor MUST use a single column: the document list and the problems list open from buttons, and the work area fills the width. From 1024 CSS px, it MUST show the list, the work area and the problems side by side. The switch depends only on the width of the window, never on the kind of device.
- **FR-017**: Every control MUST be at least 44 × 44 CSS px. No screen may scroll sideways at 360 CSS px. Nothing may depend on hover alone.
- **FR-018**: Each step screen MUST fit on a 360 × 640 screen without scrolling, except when a list of options is longer than the screen. In that case the list scrolls on its own, and the summary, the question, and the Back and Next buttons stay visible.

**Effect and condition lines**

- **FR-019**: Every effect and every condition in a flow MUST be one compact line of separate parts, never a free text to interpret. The first part is a word chosen from one fixed list, the same everywhere: add, take away, set, give, take, teach, remember, forget, go, say and end for effects, and `needs` for conditions (Story 5's table). Choosing it MUST show only the parts that word needs (for example stat and quantity), each offering the game's names as options. A line with an empty part MUST be pointed out, and the step MUST NOT move on.

**Undo**

- **FR-019a**: The editor MUST offer Undo and Redo for every change to the game's documents since the game was opened: edits in cards, flows, detailed views and the Text view, and creating, renaming and deleting documents. On a phone, Undo and Redo MUST be buttons that are always reachable; on desktop, Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) also work, except while typing inside a text box, where the box's own undo applies.
- **FR-019b**: Each Undo MUST restore the documents exactly as they were before that change, so that undoing back to the start makes every document byte-identical to the file it was read from. The history is kept in memory while the editor is open; it MUST NOT be written to the game folder, and it is cleared when another game is opened. Saving does not clear it: undoing a saved change marks the document as changed again, to be saved again. Drafts are not part of the history; discarding a draft MUST ask for confirmation first.
- **FR-019c**: After an Undo or Redo, the editor MUST show which document changed and what was undone in plain words (for example "Undone: Bread, +4 Food"), and open that document if it is not the one on screen.

**Safety of the files** (unchanged from feature 001)

- **FR-020**: All flows and cards MUST read and write the same documents as the detailed views, through the engine's own reader, checker and schema.
- **FR-021**: A header MUST be rewritten only when one of its values changes. Untouched documents MUST be saved byte for byte. Unknown attributes MUST be preserved.
- **FR-022**: Everything a flow writes MUST load in the engine with no problems added, and MUST behave in play as the summary sentence says.

### Key Entities *(include if feature involves data)*

- **Quick flow**: an ordered set of steps for one type of document or for an action, shown one full screen at a time with Back and Next. Each step asks one question, has a set of answer options (or a typed value), and may be optional or depend on an earlier answer (for example, the "when used" step only for items).
- **Step answer**: what the author chose or typed in one step. It maps to one or more attributes of the document, such as `kind: consumable` or `on-use: [ { stats: { food: 5, nerve: -2 } } ]`.
- **Summary sentence**: the plain-language description of a document, made of parts. Each part maps back to the step that edits it.
- **Card**: the compact first view of an existing document, shown on the tab labelled "Summary". It shows its summary parts, plus lines for anything the flows cannot express.
- **Draft**: a document being built whose flow is not finished. It is kept in the browser for that game, with the step reached and the answers so far, and survives reloads. It is not in the game folder until finished, and it is gone once finished or discarded.
- **Inline creation**: a referenced stat, item, lore entry or place named from within another flow. Its name is used at once, and its own quick flow waits in a queue until the current flow is finished.
- **Change history**: the ordered list of changes made since the game was opened, each with the document it touched and a plain-words description. Undo steps back through it and Redo steps forward; making a new change after undoing drops the changes that had been undone. It lives in memory only.
- **Flow queue**: the ordered list of quick flows waiting to run, each with its type and the name it was given. It lasts until every queued flow is finished, or turned into a draft by stopping.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a 360 × 640 touch screen, an author can create the example item (a consumable that changes two stats) in under 30 seconds and in at most 12 taps, counting every Next, plus typing its name, its description and the two amounts. *(Measured again by spec 003 (construction pop-ups): 12 taps, opening the steps pop-up and its Done included; the target holds.)*
- **SC-002**: Changing one value of an existing item (for example "+3 Food" to "+4 Food") takes at most 2 taps from opening the document. *(Revised by spec 003 (construction pop-ups): the card opens the steps pop-up directly; measured 2 taps, was at most 3.)*
- **SC-003**: No step screen of any quick flow needs page scrolling on a 360 × 640 screen. The summary, the question, and the Back and Next buttons are always visible.
- **SC-004**: Building the same place-with-an-action as in Story 2 takes at least 50% fewer taps or clicks than with the feature-001 detailed views. *(Not met: measured 15 against 17 at the end of 002; with spec 003's condition and steps pop-ups, 21 against 21.)*
- **SC-005**: Every document created by any quick flow in the example game loads with zero new problems and plays as its summary sentence says (checked by automated tests for each flow).
- **SC-006**: Every control in the editor is at least 44 × 44 CSS px, and no editor screen scrolls sideways at 360 CSS px. At 1023 CSS px the editor shows one column, and at 1024 CSS px three.
- **SC-007**: Opening and saving every example-game document through its card, without changes, leaves every file byte-identical.
- **SC-008**: In a hands-on session, an author who has not used the editor builds an item, a stat and a place with an action on a phone without help, and describes the experience as quick rather than cumbersome.
- **SC-009**: After any sequence of changes with no save in between, undoing all of them leaves every document byte-identical to its file, and saving then writes nothing ("Nothing to save.").

## Assumptions

- The quick flows and cards are added on top of feature 001's views, seekers and map. Those remain the place for edge cases (nested branches, bag draws, custom keys), now denser.
- The detailed views stay available from every card and every finished flow; nothing in feature 001 is removed.
- Defaults offered in the steps of a queued flow, which the author confirms or changes:
  - Stat: joins the run, starts at 5, maximum 10, shown as a bar.
  - Item: kind preselected as consumable when it was named in a "when used" or "give" step, otherwise tool.
  - Place: a location connected back to the place it was named from.
- The words of effect and condition lines are a fixed list in English, matching the rest of the editor. Anything they cannot express (nested branches, dice ranges in conditions, bag draws) goes to the detailed views.
- "Denser" and "tighter" in Story 4 are measured by FR-017 and FR-018: no sideways scroll at 360 px, 44 px controls, and the stated content visible without scrolling at 360 × 640. No separate spacing figure is set.
- The editor stays a local, single-author tool, as in feature 001. The game file format does not change.
- The example game `game-example/` is the reference for acceptance tests. The author's games in `Games/` are never read or modified.
- Serving the editor to a phone over the local network is not part of this feature. It was recorded separately when constitution v1.1.0 was adopted. Phone layouts are developed and checked at phone width on the desktop browser until then.
