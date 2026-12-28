# Feature Specification: Pulls, Tags and Kept Values in Workshop Mode

**Feature Branch**: `006-workshop-pulls-and-tags`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "Improve the workshop. The advanced commands of pulling from a folder will be extended to also pull from tagged elements, and you can add X tags to the elements, and that behaviour will have a quest. Also the pin of 'pull from tag' will have the 'store into' section to name the element. The advanced command of defining an element variable will also be there, so 'pull from tag' will be able to pull things with variables and use those variables inside the workshop."

## Context

The engine can already build a game from piles of documents. A value can be drawn when the run is built
(`/drawfrom(encounters)`, `/drawuniquefrom(sections, 2)`, `/all(classes)`), filtered by tag
(`tag=night`, using `tags: night, water` in the documents). What was drawn can be kept under a name
(`let: { rumour: /drawfrom(rumours) }`, a scene's `as: class`) and used later (`{{rumour}}`,
`{{class.name}}`, `class == warden`). Any document can carry fields of its own and they can be read as
`{{document.key}}`.

Workshop mode (feature 004) hides all of this. A draw shows only as a string to a "pile" card. A header
value written as a command, a `let`, or fields of an author's own appear as sealed **Advanced** pins
that only open the advanced editor. An author who learns the game in Workshop mode never meets the
part of the engine that makes every run different.

This feature brings it into Workshop mode, in Workshop's own way: sentences with blanks to tap, pins that
unlock with a quest, and no syntax to type.

- **Tags.** Any card can carry tags, as many as the author likes, picked from the tags the game already
  uses or made on the spot.
- **Pull from…** A pin that pulls one thing, several things, never the same thing twice, or everything,
  from a folder, a list, or from every element carrying given tags. Its **store into** blank names what was
  pulled, so the rest of the game can use it.
- **Values of its own.** A card can hold values of its own ("price is 4", "rations is 3"), and use them in
  its own checks and results ("only if coin is at least its price").
- **Using what was pulled.** Names stored by a pull are offered wherever Workshop asks
  for a name or a number: in text, in "Go to", "Give", in checks and in sums. That includes the values a
  pulled element carries ("the foe's strength").
- **A quest** teaches tags and pulling, building a small pile in the author's own game, and unlocks the
  new pins.

Constitution v1.4.1 applies: files are the source of truth, phone first, plain words, nothing typed that
the editor knows, Workshop pins read and write through the engine's own reader, and visual elements are
`.html` files (Principle VI).

## Clarifications

### Session 2026-12-28

- Q: What is an "element variable"? → A: Values a card carries of its own, as in a caravan card with
  "price 4, rations 3, morale 0": the card uses them in its own checks and results ("only if coin is at
  least its price", "take away its price in coin"), and whoever pulls the card reads them ("the caravan's
  price"). Keeping a value while playing (the engine's `let`) is not part of this feature.
- Q: Does a pull by tag look across the whole game or inside one folder? → A: Both: the whole game by
  default (a new form the engine reads: tags and no folder means every document), or narrowed to one folder
  (already supported).
- Q: Which cards can carry a Pull from… pin, and where is the stored name used? → A: Every card. On the
  game card the name is read everywhere ("foe"); on another card it belongs to that card: the card itself
  reads it as "its special", other cards as "the market's special".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tag my cards (Priority: P1)

An author has several encounter cards. On each one they pin **Tags** and tap to add tags: "night",
"forest", "water". The tags already used in the game are offered first; a new one can be made on the
spot. A tag can be removed with ✕. The card shows its tags as chips.

**Why this priority**: tags are what a pull filters on. Without them, "pull from tagged elements" has
nothing to work with.

**Independent Test**: tag three cards in Workshop mode, open their files in the advanced editor and see
`tags:` with exactly those tags; remove one tag and see it gone from the file and the card.

**Acceptance Scenarios**:

1. **Given** a card without tags and the tags tool unlocked, **When** the author pins Tags and adds
   "night" and "forest", **Then** the file has `tags: night, forest` and the card shows both as chips.
2. **Given** another card, **When** the author adds a tag, **Then** "night" and "forest" are offered
   first, each with how many cards carry it.
3. **Given** a tag on a card, **When** the author removes it, **Then** the file no longer has it; when
   the last tag is removed, the `tags` key is removed.
4. **Given** a card whose file writes its tags in another accepted form (a list), **When** a tag is added,
   **Then** the other tags keep their order and spelling.

---

### User Story 2 - Pull something into the game and name it (Priority: P1)

The author wants each run to meet a different foe. On the game card they pin **Pull from…**, choose
**one, never the same twice**, choose **elements tagged** "foe", and in **store into** write "foe". The
sentence reads: *Pull one (never twice) of the elements tagged foe, store into foe*. Play test shows a
different foe on each new run.

**Why this priority**: this is the heart of the feature: the engine's draws, made without syntax.

**Independent Test**: build the pull above, open the file, see `foe: /drawuniquefrom(…, tag=foe)` (or the
equivalent the engine reads), and play three runs that meet different foes.

**Acceptance Scenarios**:

1. **Given** the pulling tool unlocked, **When** the author pins Pull from… and chooses how many (one,
   one never twice, a number of them, all), where from (a folder, a list, or elements with tags) and a
   name to store into, **Then** the file holds one value under that name that the engine reads as that
   pull, and the problems list stays empty.
2. **Given** a pull from tags, **When** the author picks the tags, **Then** only tags already used in the
   game are offered, each with how many elements carry it, and the pin says how many elements the pull can
   draw from now ("3 elements can be pulled").
3. **Given** a pull that can draw from nothing (no element has the tags, the folder is empty), **Then** the
   pin says so in plain words, before play.
4. **Given** a store-into name already used on this card or by another stored value, **Then** the pin says
   so and offers a free name.
5. **Given** a header value written by hand as a draw the pin can express, **When** the card opens,
   **Then** it shows as a Pull from… pin, not as an Advanced pin; one it cannot express stays Advanced,
   unchanged.

---

### User Story 3 - Use what was pulled (Priority: P1)

Having stored "foe", the author writes on a place: *You face {{foe}}*, by tapping **+ Insert** in the
text and picking "foe" (what was pulled). In a list of results they choose **Go to** and pick "the place
stored in *next-stop*". In a check they compare **foe's strength** with **Nerve**. Every blank that asks
for a name of a kind offers the stored names that can hold that kind.

**Why this priority**: a pull is only worth making if what it gives can be used; it is what makes runs
differ in play.

**Independent Test**: insert a stored name into text, use one in Go to and one in a check; open the files
and see `{{foe}}`, `go: "{{next-stop}}"` (or the form the engine reads) and `foe.strength`; play and see
them follow the run.

**Acceptance Scenarios**:

1. **Given** stored values in the game, **When** the author taps + Insert in a card's text, **Then** the
   stored names and, for each pulled element, its values are offered; picking one writes the reference the
   engine reads into the text at the cursor.
2. **Given** a blank asking for a place, an item, a lore entry or a scene, **When** the picker opens,
   **Then** it also offers the stored names whose pull draws only that kind, marked "pulled" with where
   they come from.
3. **Given** a check or a sum, **When** the author picks a value, **Then** stored numbers and the number
   values of pulled elements are offered beside stats ("foe's strength").
4. **Given** a reference to a stored name that no longer exists, **Then** the card and the game health say
   so in plain words, and the reference is shown, not lost.

---

### User Story 4 - Give a card values of its own, and use them (Priority: P1)

A caravan card should cost something to join. The author pins **Values** on it and adds rows: *price is
4*, *rations is 3*, *morale is 0*. Then, on the same card, they make it choosable *only if coin is at least
its price*, and on choosing it *take away its price in coin*: "its price" is offered in every check, sum
and amount of the card. When a caravan is pulled and stored as "caravan", other cards read "the
caravan's rations".

**Why this priority**: values a card carries are what the request calls element variables; they make a
card self-contained (its rules read its own numbers) and make pulled elements worth using.

**Independent Test**: add three values to a card, use one in a check and one in a result of the same card,
open the file and see the fields and the bare names in the condition and the step; pull such cards and use
"caravan's rations" in a check elsewhere.

**Acceptance Scenarios**:

1. **Given** the values tool unlocked, **When** the author adds a value with a name and a number or a
   word, **Then** the file has that field and the card shows the row as a sentence ("price is 4").
2. **Given** a card with values, **When** the author builds a check, a sum or an amount on the same card,
   **Then** its number values are offered as "its price", and picking one writes the bare name the engine
   reads from the card itself.
3. **Given** several cards carrying the same value names (every caravan has a price), **When** the author
   adds a value to another one, **Then** those names are offered first.
4. **Given** a value name the engine reserves (name, type, step, tags, available…) or one another pin of
   the card already uses, **Then** the pin says so and refuses it.
5. **Given** a card's value is removed while a check of the card still reads it, **Then** the card and
   the problems list say so in plain words, and the check keeps the name as written.

---

### User Story 5 - Learn it through a quest (Priority: P2)

A teaching quest, **"Let chance decide who you meet"**, walks the author through it in their own game:
make two or three small cards of one kind, tag them, pull one of them on the game card into a name, and
use that name in a text. Done ✔ checks the files. The quest unlocks the tags and pulling tools; a second
step of it (or a follow-up quest) unlocks values.

**Why this priority**: in Workshop mode every tool is learned through a quest; the request asks for one.

**Independent Test**: from a game with a few places, start the quest, follow its steps, press Done ✔,
and see it completed, stamped, and the tools unlocked.

**Acceptance Scenarios**:

1. **Given** the quest not done, **When** the files contain at least two elements sharing a tag, a pull
   that draws from that tag into a name, and a text using that name, **Then** Done ✔ completes it.
2. **Given** the quest in progress, **Then** its tools are lent, as for every quest, and each step
   outlines what to tap.
3. **Given** "Try it" after the quest, **Then** play starts at the card that uses the pulled name.

---

### Edge Cases

- **A pull into a name the engine also knows as a stat, a document or a game value**: the pin warns that
  the name is already taken, because a word is looked up in a fixed order and the wrong thing would be
  read.
- **A pull of several, or of all**: what is stored is a list; blanks that need one thing do not offer it,
  text shows it as a list, and the picker says why it is not offered elsewhere.
- **Tags written with different case or spacing** ("Night", "night "): they are the same tag, as the
  engine reads them; the editor shows the spelling most used.
- **A tagged element that is not available yet** (`available:`): it is counted in "can be pulled" with a
  note that it joins only once available.
- **An element whose tags are written by a command or a reference**: shown as an Advanced pin, never
  rewritten.
- **A pull from a list file** (lines, not documents): what is stored is a word; it is offered for text,
  not for blanks asking for a place or an item.
- **The game card's stored names and a card's own names**: a value stored on the game card is read
  everywhere by its name; one stored on another card is read as that card's value ("the market's
  special"), and is offered as such.
- **Undo**: adding a tag, building a pull, adding a value: each is one undo entry, as in the rest of
  Workshop mode.
- **The advanced editor**: everything written by these pins reads the same in the advanced editor, and
  what the advanced editor writes in these forms shows as these pins.

## Requirements *(mandatory)*

### Functional Requirements

**Tags**

- **FR-001**: Workshop mode MUST offer a **Tags** pin on every kind of card except the game card. It adds,
  shows and removes tags; the file's `tags` key holds them.
- **FR-002**: Adding a tag MUST offer the game's existing tags first, with how many cards carry each,
  and allow a new tag. Tags compare as the engine compares them (case and spacing ignored).
- **FR-003**: Changing tags MUST keep the other tags' order and spelling and the form the file uses; the
  last tag removed removes the key.

**Pull from…**

- **FR-004**: Workshop mode MUST offer a **Pull from…** pin, on every kind of card, that builds, as a sentence with blanks:
  how many (one; one never repeated in the run; a number of them; all), where from (a folder; a list file;
  elements carrying all of the chosen tags, from the whole game by default or narrowed to one folder),
  and **store into**
  (the name it is kept under).
- **FR-005**: A Pull from… pin MUST write one value that the engine reads as that pull, and nothing else.
  A hand-written value the pin can express MUST open as that pin; one it cannot express MUST stay an
  Advanced pin, unchanged.
- **FR-006**: The pin MUST say in plain words how many elements it can pull from now, warn when that is
  none or fewer than the number asked for, and warn when the store-into name collides with a stat, a
  document, a game value or another stored name.
- **FR-007**: Pulling from tagged elements across the whole game MUST be supported by the engine: a pull
  with tags and no folder draws from every document of the game carrying all those tags (the game card
  excluded), read and checked as every other pull (the same "ran out" and "nothing to draw" problems),
  and explained in GUIDE.md. A pull by tag narrowed to one folder keeps working as today.

**Values of a card**

- **FR-008**: Workshop mode MUST offer a **Values** pin: rows of *name is value* (a number or a word),
  written as fields of the card's own; names the engine reserves or that another pin uses are refused.
- **FR-009**: A card's own number values MUST be offered as "its *value*" in every check, sum and amount of
  that card, written as the bare name the engine reads from the card itself.

**Using stored names and values**

- **FR-010**: Every stored name (from Pull from… pins) MUST be offered, as "*name*" when stored on the
  game card, as "its *name*" on the card that stores it, and as "*card*'s *name*" on other cards, with
  where it comes from and what it can hold, in: text (+ Insert), blanks asking for one element of a kind
  (only when the pull draws only that kind and only one thing), checks and sums (numbers, and the number
  values of pulled elements).
- **FR-011**: A pulled element's values (from FR-008 on the elements it can draw) MUST be offered as
  "*stored name*'s *value*", when every element the pull can draw has that value.
- **FR-012**: A reference to a stored name or value that does not exist MUST be reported in plain words on
  the card and in Workshop's game health (its "no problems" check), and kept as written; the engine already
  reports a missing document when a run is built.

**Learning it**

- **FR-013**: New tools MUST be added: **Tags and pulling** (Tags pin, Pull from… pin, stored names in
  pickers) and **Values** (Values pin, a card's own values in its checks and sums). They are locked at first and appear under "More
  tools…" with "Show me".
- **FR-014**: A teaching quest MUST teach tags and pulling with steps in the author's own game, be done
  when the files show two elements sharing a tag, a pull from that tag into a name, and a use of that
  name, and unlock the Tags and pulling tool; Values MUST also be taught (by a step of it or by a second
  quest) and unlocked by it.
- **FR-015**: The board MUST show a pull's string to the elements it can draw from (or to their pile), as
  it shows draws today, and the stack MUST list it in words.

**Everything else Workshop mode promises**

- **FR-016**: Every change MUST be one undo entry, MUST rewrite only the keys it owns, and MUST read the
  same in the advanced editor (constitution V).
- **FR-017**: Every new pin, picker and step MUST work at 360 CSS px with touch, with 44 × 44 targets, and
  be named for screen readers (constitution II).
- **FR-018**: Every new visual element MUST be an `.html` element in `editor/elements/workshop/`
  (constitution VI), and the screen baselines MUST be extended to the new pins, pickers and quest.
- **FR-019**: GUIDE.md MUST describe tags, pulls, values and keeping in Workshop mode.

### Key Entities

- **Tag**: a word on an element (`tags:`), compared without case or spacing; a pull can require several.
- **Pull**: how many, from where (folder, list, tags with an optional folder), and the name it is stored
  into; written as one value the engine reads.
- **Stored name**: a name a pull is stored into, with its origin (which card), and what it can hold (one
  element of a kind, several, a word, a number).
- **Value of a card**: a field of an element's own (name and a number or a word), read by the card itself
  as "its *value*" and through a stored name as "*stored*'s *value*".
- **Quest "Let chance decide who you meet"**: steps, a done check on the files, the tools it unlocks.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An author who knows Workshop mode tags three cards and builds a pull from that tag into a
  name in under 3 minutes on a phone, without opening the advanced editor.
- **SC-002**: 100% of the pulls the pin can build, and every pull in the sample game, are read by the
  engine with no problems, and open again in Workshop mode as the same pin (round trip).
- **SC-003**: In ten play-test runs of a game with a unique pull from four tagged elements, at least three
  different elements are met.
- **SC-004**: Every stored name and pulled value appears in the pickers where it can be used, and in none
  where it cannot, in 100% of the cases the tests cover.
- **SC-005**: The new quest can be completed from a game with only places, with Done ✔ succeeding on the
  first press after its steps are followed.
- **SC-006**: Every existing test still passes, all existing screen baselines still match, and no file
  of the sample game is rewritten by opening it in Workshop mode.

## Assumptions

- The pull is written where the engine already reads a command: as a value of the card's header under the
  store-into name (clarified: on every card).
- "Several" stores a list; Workshop mode offers lists only in text.
- The scene's existing choices and "remembered as" stay as they are; this feature does not change them.
- Tags on the game card are not offered (it is never pulled).
- The quest is a teaching quest (not part of the first chapter), suggested once the first chapter is done
  or opened from the quest log, like the other teaching quests.
- The engine change is limited to pulling from tagged elements across the whole game (FR-007); every other
  pull already exists.

## Dependencies

- Feature 004 (Workshop mode): pins, picker, quests, tools, board.
- Feature 005: Workshop screens are elements; the screen baselines guard them.
- The engine's draws, tags, keep step and `{{…}}` references.

## Out of Scope

- Pulling inside conditions written by hand in other forms, and nested pulls (a pull whose source is itself
  a stored name) beyond what the engine already reads.
- Changing the advanced editor, except where it must read the new whole-game tag pull.
- Weights, chances or "rarity" on pulls.
- Keeping a value while playing (the engine's `let` step) in Workshop mode: it stays an Advanced result.
