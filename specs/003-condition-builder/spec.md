# Feature Specification: Condition Builder

**Feature Branch**: `003-condition-builder`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "The field of the 'only if' should be a condition by condition setting with the possibility to set groups and connections. If the model supports 'a > 4', the first I would choose is 'larger than', then that will change allowing a stat or a number on each side. flag(a) should choose 'check flag' and choose if set or unset, and so on. Plus allowing the type of connection with the next (and/or/xor/nand/nor), and grouping in 'all of these' or 'any of these'. For all the fields that require programming or conditioning. The user can explore the app and the possibilities should be accessible and easy to use."

## Context

Conditions decide when things happen: when an action is offered, when a place can be entered, when a document is available, when an item can be used, which branch of steps runs. Today an author types them as code, for example `voice >= 2 and not flag(snapped)`. Feature 002 added `needs` lines for the simplest cases, but anything beyond a plain list of "and" still falls back to typed text. That means remembering a syntax and every function name: `has`, `knows`, `visited`, `at`, `unlocked`, `drawn`, `turn`, `count` and so on.

This feature replaces typing with a builder. The author picks what kind of check each condition is, fills in only the parts that kind needs from the game's own names, connects conditions to each other, and groups them. Everything the engine's conditions can say is reachable by tapping, so an author can discover the possibilities by exploring instead of reading the guide.

Constitution v1.2.0 applies: phones first (44 px targets, 360 px wide, nothing hover-only); files remain the source of truth; the editor reuses the engine's reader.

## Clarifications

### Session 2026-12-24

- Q: When an author connects two conditions with xor, nand or nor, what goes into the file? → A: The engine gains them as new words: `a xor b`, `a nand b`, `a nor b` (a change to the file format, documented in GUIDE.md).
- Q: How should a condition with several checks and groups be edited? → A: The field only shows the condition as text (its plain-words sentence); clicking it opens a separate editing screen that holds all the builder's complexity, on every screen size.
- Q: Should a whole group be reversible, with "none of these" and "not all of these" as well as "all of these" and "any of these"? → A: Yes: groups offer four settings (all, any, none, not all); reversed groups are stored as `not (…)` around the group.
- Q: How should an author put conditions into a group on the condition screen? → A: Both: "+ Add a group" adds an empty group to fill, and every row has "Group with the next one" to wrap existing conditions; no multi-select.
- Q: Should the builder also cover calculated amounts, or only true/false conditions? → A: Everything that results in logic or behaviour gets its own pop-up detailed construction screen: conditions (the condition screen), calculated amounts (a calculation screen) and lists of steps (a steps screen). Each field shows plain words and opens its screen on click.
- Q: Inside the quick flows, should simple steps stay inline or open the steps screen? → A: Everything opens a pop-up, everywhere (flows included), except where a number goes. A number field stays inline; choosing to put a variable there opens a variable discovery pop-up that lists the game's variables and lets new ones be defined.
- Q: When pop-ups are stacked, does an inner Done save to the file, or only the outermost Done? → A: Inner Done only hands the result back to the pop-up underneath; only the outermost Done saves; Cancel discards that level and everything opened from it; a whole stack is one undoable change.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build a condition one check at a time (Priority: P1)

An author sees a condition field, for example an action's "Only if". The field itself only shows the condition in plain words ("Coin is at least 2 and any of: carrying the pass, knowing the gate", or "Always" when empty). Clicking it opens the **condition screen**, a separate editing screen where all the builder's complexity lives, so the form it came from stays short. On the condition screen, "+ Add a condition" asks **what kind of check?** and lists every kind by name, grouped so they are easy to scan:

- **Compare numbers**:
  - larger than, smaller than, at least, at most, equal to, not equal to;
  - each side can be a number, a stat, how many of an item are carried, the turn number, or the number of earlier runs.
- **Flags**: check a flag, set or not set.
- **Things carried**: carrying an item (at least a number of them), or not.
- **Knowledge**: knowing a lore entry, or not.
- **Places**: has visited a place; is at a place; or not.
- **Earlier runs**: something was unlocked in an earlier run, or not.
- **This run**: a document was drawn into this run, or not.
- **Remembered values**: a value kept earlier (such as the origin chosen at the start) is, or is not, a given document or text.

Choosing a kind shows only that kind's parts, each a choice from the game's own stats, items, flags, places, lore and documents. A sentence in plain words under the condition says what it checks, for example: "Voice is larger than 4."

**Why this priority**: it is the core of the request. Without it, every condition beyond the simplest still means typing code.

**Independent Test**: on a phone-sized screen, in an action of the example game, build "Coin is at least 2" and "the flag met-peddler is not set" without typing anything but the number. Check that the file holds the condition the engine expects, and that play test offers the action only when both are true.

**Acceptance Scenarios**:

1. **Given** an action with no condition, **When** the author taps "+ Add a condition", **Then** the kinds of check are listed by name, grouped as above, every option is visible without typing, and each kind has a one-line explanation.
2. **Given** the author chose "larger than", **When** the condition shows its parts, **Then** each side offers "a number" or "a stat" (and the other side kinds), and choosing "a stat" on the left and "4" on the right reads "Voice is larger than 4".
3. **Given** the author chose "check a flag", **When** the parts appear, **Then** they are the flag (from the game's flags, or a new name) and "is set" / "is not set".
4. **Given** a condition already built, **When** the author changes its kind, **Then** the parts it shares with the new kind (a stat, a number, an item) are kept and the rest are asked for.
5. **Given** the author removes the last condition, **When** the field is empty, **Then** it reads "Always" and the key is removed from the file, as an empty condition means today.

---

### User Story 2 - Connect conditions and group them (Priority: P1)

Between two conditions, a connection is chosen from **and**, **or**, **xor** (exactly one of the two), **nand** (not both) and **nor** (neither). Each connection is shown in words beside its symbol.

Conditions can be put into a **group**. A group reads as one condition, can be connected to its neighbours like one, and can hold further groups. A group offers quick settings that set every connection inside it: **"all of these"** (every connection is "and") and **"any of these"** (every connection is "or").

The builder always shows exactly how the engine will read the whole. When connections of different kinds are mixed at one level, it places them in visible groups, so a reading never depends on a hidden rule of precedence.

**Why this priority**: the request names connections and grouping explicitly. Real conditions combine checks ("enough coin, and either a pass or knowing the gate"), and that is where typed code becomes error-prone.

**Independent Test**: build "Coin is at least 2, and any of these: carrying the pass, knowing the gate" in the example game. Check that play test offers the action for each combination exactly as the builder's sentence says.

**Acceptance Scenarios**:

1. **Given** two conditions, **When** the author taps the connection between them, **Then** and, or, xor, nand and nor are offered, each with its meaning in words.
2. **Given** three conditions, **When** the author chooses "Group with the next one" on the first, **Then** the first two become one group, shown as a framed block. The group can be connected to the third condition and moved as a unit. "+ Add a group" instead adds an empty group, filled from its own "+ Add a condition".
3. **Given** a group, **When** the author chooses "any of these", **Then** every connection inside it becomes "or", and the sentence reads "any of: carrying the pass, knowing the gate".
4. **Given** the author sets "a and b or c" at one level, **When** the builder shows it, **Then** it groups "a and b" visibly (the way the engine reads it), and the sentence matches.
5. **Given** conditions built with xor, nand or nor, **When** the game is played, **Then** the result for every combination of true and false matches the meaning shown in the builder.
6. **Given** a group of three flags, **When** the author chooses "none of these", **Then** the file holds `not (flag(a) or flag(b) or flag(c))`, the sentence reads "none of: …", and play test agrees for every combination.

---

### User Story 3 - The same builder everywhere a condition is written (Priority: P1)

Every field that holds a condition uses the builder, in the detailed views (feature 001), in the quick flows (feature 002) and on the cards:

- an action's "Only if";
- "only if" branches inside lists of steps;
- a place's "can be entered if" and "hidden while";
- a document's "available if";
- a choice's "allowed if";
- an item's "usable if".

It replaces feature 002's `needs` lines for conditions. Effect lines move inside the steps screen (Story 5).

**Why this priority**: the request asks for "all the fields that require programming or conditioning". A builder in one place and code in another would keep the old difficulty.

**Independent Test**: open each kind of condition field in the example game. The field opens in the builder, and a condition built there reads back identically after reopening the document.

**Acceptance Scenarios**:

1. **Given** the gate (`access: has(pass)`, `hidden: not knows(the-gate)`), **When** its Header view is opened, **Then** each field is a one-line field, reading "carrying the pass" and "not knowing the gate". Clicking either opens the condition screen with that one check.
2. **Given** the clearing's nested branch (`if: nerve >= 2`, then `if: has(bread)`), **When** its Actions view is opened, **Then** each branch's condition is shown in the builder.
3. **Given** a quick flow's "When can it be used?" step, **When** it opens, **Then** it shows the one-line condition field, with Back and Next as in feature 002. Clicking the field opens the condition screen, and Done returns to the flow step.
4. **Given** a card part such as "Usable if: Food is less than 10", **When** the author taps it, **Then** the condition screen opens on that condition.
5. **Given** any condition field in a detailed view, **When** the document is shown, **Then** the field is a single line of plain words, and clicking it opens the condition screen. Cancel there leaves the condition and the file unchanged.

---

### User Story 4 - Nothing is lost: text when the builder cannot say it (Priority: P2)

Some conditions cannot be shown as checks and connections, such as a condition with a mistake in it, or one using something the screens do not offer. Such a condition is kept exactly as written and shown as text, with a plain note saying why, and it can still be edited as text. Any condition, built or not, can be switched to its text and back. Switching back works whenever the text can be shown as checks.

**Why this priority**: authors already have conditions written by hand. Losing or reformatting them would break the trust feature 001 built ("files are the source of truth").

**Independent Test**: open a condition with a mistake in it (from `tests/broken`). It shows as text with the reason, and saving without changes leaves the file byte-identical.

**Acceptance Scenarios**:

1. **Given** a condition the builder cannot represent (a mistake in it, or a function the screens do not offer), **When** its field is shown, **Then** the text appears unchanged with the actual reason, for example "Shown as text: this condition cannot be read: …", and it can be edited.
2. **Given** any condition, **When** the author chooses "Edit as text" and changes nothing, **Then** switching back shows the same checks, and the file is unchanged.
3. **Given** a document whose conditions were not touched, **When** it is saved, **Then** the file is byte-identical, even when the builder would have written those conditions differently.

---

### User Story 5 - Calculations and lists of steps get their own construction screens too (Priority: P2)

The same pattern covers every other field that produces behaviour. The field shows plain words, and clicking it opens its own construction screen:

- **Calculated amounts**, such as the amount in "add to Food" (`caravan.meals - 5`, `1d20 + might`), or either side of a comparison. They open the **calculation screen**:
  - a calculation is built from values: a number, a stat, dice, how many of an item are carried, the turn number, the number of earlier runs, or a remembered value;
  - values are joined by plus, minus, times, divided by and remainder, with brackets as groups;
  - it reads as a sentence, for example "the caravan's meals minus 5".
- **Lists of steps**, such as an action's "what it does" or a place's "each time the player enters". They open the **steps screen**, which holds feature 002's effect lines, the "only if" branches (whose conditions open the condition screen), and their nesting.

**Why this priority**: the request is that "all actions that result in logic/behaviour" have their own detailed construction. Conditions come first because they are the most error-prone; calculations and steps then follow the same pattern.

**Independent Test**: in the example game, change the food every-turn step `if: turn() % 2 = 0` through the condition screen (the left side opens the calculation screen: the turn number, remainder, 2). Change a place's "each time the player enters" through the steps screen. Both files hold what the screens said, and play test agrees.

**Acceptance Scenarios**:

1. **Given** an effect amount `caravan.meals - 5`, **When** its field is shown, **Then** it reads in plain words, and clicking it opens the calculation screen with two values (a remembered value's meals, and 5) joined by minus.
2. **Given** a comparison side, **When** the author chooses "a calculation" for it, **Then** the calculation screen opens, and Done returns to the condition screen with the side shown as a sentence.
3. **Given** an action's "what it does", **When** its field is clicked, **Then** the steps screen opens with its lines and branches, and Done returns with the field summarising the steps in plain words.
4. **Given** a calculation or list of steps the screens cannot represent, **When** it is opened, **Then** it is kept exactly as written, as editable text with a plain reason (as Story 4 does for conditions).

---

### User Story 6 - Explore and learn the possibilities (Priority: P3)

The builder teaches as it goes:
- every kind of check and every connection has a short explanation;
- the sentence under the whole condition is updated after every change;
- the options in each part come from the game itself, so an author sees which stats, items and flags exist.

An author who has never read the guide can find out what conditions can do by opening the list of kinds.

**Why this priority**: the request asks that the possibilities be "accessible and easy to use" for someone exploring. Explanations add to Stories 1–3 rather than enabling them.

**Independent Test**: with no guide open, ask someone to make an action that appears only on the first visit to a place and only while carrying a lantern. They find "has visited … not" and "carrying an item" from the list unaided.

**Acceptance Scenarios**:

1. **Given** the list of kinds is open, **When** the author looks at any entry, **Then** a one-line explanation is visible beside it, not only on hover.
2. **Given** any change to the condition, **When** it is made, **Then** the whole condition's sentence is updated at once.

---

### Edge Cases

- **Empty group**: a group with no conditions in it is removed when the author leaves the field. It is never written to the file.
- **A single condition inside a group**: written without the extra grouping. The builder shows it as a plain condition the next time it opens.
- **Names that do not exist**: a stat, item, flag or place typed in a part that the game does not have is offered for creation as in feature 002 (queued, or used at once for flags). Until it exists, the problems list reports it as today.
- **Deep nesting**: groups can nest at least four levels deep. On a 360 px screen, each level is indented by a small fixed step and long names wrap, so there is no sideways scroll.
- **Names written differently**: `Coin`, `coin` and `co-in` are the same stat to the engine. The builder shows the game's display name and keeps the file's spelling for conditions it does not change.
- **Dice in a condition**: rolls in conditions are only valid where the engine allows them (inside steps, not in an action's "Only if"). The builder offers "a dice roll" as a side only where it is allowed.
- **Dynamic names** (`{{origin.home}}`): shown as "decided during play" and kept as written.
- **Header comments**: changing a condition in a header with `#` comments still asks once, as in feature 001, at the outermost Done.
- **Leaving with pop-ups open** (opening another document, or closing the editor): open pop-ups are treated as Cancel, and the author is asked first if anything in them has changed.

## Requirements *(mandatory)*

### Functional Requirements

**The builder**

- **FR-001**: Every condition field MUST show only the condition as one line of plain words (or "Always" when empty), as a control that opens the **condition screen**, on every screen size.
  - The condition screen holds the whole builder: one row per condition, groups, connections, "+ Add a condition" and "Edit as text".
  - It has Done (keep the changes) and Cancel (discard them). Done returns to where the author was.
  - On a phone it fills the screen; on desktop it may be a large dialog. Either way, nothing of the builder appears inside the form itself.
  - Typing is needed only for numbers, new names and plain text values.
- **FR-001a**: Inside a quick flow (feature 002), condition steps and step-list steps MUST show the same one-line fields as everywhere else. Opening them shows the condition screen or the steps screen, and Done returns to the flow step.
- **FR-001b**: The only part edited inline, anywhere, is a number. Every other part opens a pop-up:
  - names (stats, items, flags, lore, places, documents) open a discovery pop-up;
  - conditions, calculations and lists of steps open their construction screens.
- **FR-001c**: Every number field MUST offer "use a variable instead". Choosing it opens the **variable discovery pop-up**, which:
  - lists every variable the game has, by kind: stats; how many of an item are carried; the turn number; the number of earlier runs; remembered values (kept with "keep a value" or "remember the choice as"); and calculations (which open the calculation screen);
  - shows each variable's description and where it is used, as feature 001's seekers do;
  - lets a new variable be defined on the spot. A new stat is queued and set up as in feature 002; a new remembered value asks for its name, and where it is first kept.
- **FR-001d**: Discovery pop-ups for names MUST list the game's own entries with their descriptions and uses, filtered as the author types, with the most recently used first. They MUST allow creating a new one (queued as in feature 002, or used at once for flags).
- **FR-002**: Adding a condition MUST start with choosing its kind from a list covering everything the engine's conditions can say, as grouped in Story 1. Each kind MUST have a one-line explanation visible beside it.
- **FR-003**: A condition MUST show only the parts its kind needs. Each part that names something opens the discovery pop-up of FR-001d.
- **FR-004**: Comparisons MUST allow, on each side, a number, a stat, how many of an item are carried, the turn number, or the number of earlier runs. A dice roll is allowed only where the engine allows it.
- **FR-005**: Checks that can be negated (flag, item, lore, visited, at, unlocked, drawn, remembered value) MUST offer the negation as an explicit choice: "is set / is not set", "carrying / not carrying", and so on.
- **FR-006**: Changing a condition's kind MUST keep the parts the new kind shares with the old one.
- **FR-007**: A plain-words sentence for the whole condition MUST be shown and updated after every change. Each row MUST also show its own sentence.

**Connections and groups**

- **FR-008**: Between neighbouring conditions or groups, the author MUST be able to choose the connection: and, or, xor, nand, nor. Each MUST be shown with its meaning in words.
- **FR-009**: The author MUST be able to make, change and undo groups with one finger, with no multi-select mode:
  - "+ Add a group" adds an empty group at that level, filled with its own "+ Add a condition";
  - every condition or group has "Group with the next one", which wraps it and its next neighbour into a new group;
  - every group has "Ungroup";
  - groups can nest;
  - every condition or group can be moved up and down within its level, and into or out of a neighbouring group.
- **FR-010**: A group MUST offer four settings:
  - **all of these**: every connection inside becomes "and";
  - **any of these**: every connection inside becomes "or";
  - **none of these**: "any of these", reversed, stored as `not (a or b or …)`;
  - **not all of these**: "all of these", reversed, stored as `not (a and b and …)`.

  A group whose connections were set one by one MAY also be reversed, stored as `not (…)` around it. When a file is opened, `not (…)` around a group is shown as the matching setting.
- **FR-011**: The builder MUST show the grouping exactly as the engine evaluates it. When different connections are mixed at one level, it MUST make the grouping visible instead of relying on hidden precedence.
- **FR-012**: xor, nand and nor MUST be added to the engine's condition language as new words, written in files as `a xor b`, `a nand b` and `a nor b`.
  - Meanings: xor is true when exactly one side is true; nand is `not (a and b)`; nor is `not (a or b)`.
  - The engine, its checker and the editor MUST all read them. GUIDE.md MUST document them in the same change, as constitution Principle V requires for a change to the file format.
  - Games that do not use the new words are unaffected. A game that uses them needs an engine that knows them.

**Everywhere**

- **FR-013**: The builder MUST be used for every condition field: action "Only if", branch conditions inside step lists, "can be entered if", "hidden while", "available if", "allowed if", and "usable if". This applies in the detailed views, in the quick flows and from the cards.
- **FR-014**: The builder MUST replace feature 002's `needs` condition lines. Feature 002's effect lines move inside the steps screen and are no longer edited inline (FR-001b, FR-022).

**Calculations and lists of steps**

- **FR-020**: Every field holding a calculated amount MUST show it as plain words and open the **calculation screen** on click. The calculation screen MUST:
  - build the amount from values (number, stat, dice where the engine allows them, item count, turn number, number of earlier runs, remembered value) joined by plus, minus, times, divided by and remainder, with brackets as groups;
  - show a sentence for the whole calculation;
  - offer "Edit as text";
  - have Done and Cancel.
- **FR-021**: A comparison side MAY be a calculation, which opens the calculation screen from the condition screen.
- **FR-022**: Every field holding a list of steps (an action's "what it does", and every "each time…", "when used", "when chosen", "after every decision" list) MUST show a plain-words summary and open the **steps screen** on click. This applies in the detailed views, on the cards and in the quick flows alike.
  - The steps screen holds feature 002's effect lines and the "only if" branches with their nesting.
  - A branch's condition opens the condition screen; an amount opens the calculation screen.
  - Done and Cancel apply to the whole list.
- **FR-023**: The three screens MUST behave alike: same layout, same Done and Cancel, same "Edit as text", same plain reason for anything kept as text. Screens opened from another screen return to it on Done.
- **FR-024**: Pop-ups stack:
  - Done on an inner pop-up only hands its result back to the pop-up underneath;
  - nothing reaches the document until the outermost pop-up's Done;
  - Cancel at any level discards that level and everything opened from it, leaving the level underneath as it was before;
  - each outermost Done is one change in the undo history (feature 002), described in plain words;
  - the stack is visible as a short trail at the top ("Steps › Only if › Calculation"), so the author always knows how deep they are.

**Safety of the files**

- **FR-015**: A condition the author did not change MUST NOT be rewritten, even if the builder would write it differently.
- **FR-016**: A condition the builder cannot represent MUST be shown exactly as written, with a plain reason, and stay editable as text. Every condition MUST offer "Edit as text", and switching back to the builder MUST work whenever the text can be shown as checks.
- **FR-017**: Every condition the builder writes MUST be read by the engine with the meaning the builder shows, for every combination of true and false of its parts.
- **FR-018**: Conditions MUST be read through the engine's own expression reader, so the builder and the engine never disagree about what a condition says.

**Phone first**

- **FR-019**: On a 360 px wide screen, every control MUST be at least 44 × 44 CSS px. There MUST be no sideways scroll at four levels of nesting, and nothing may depend on hover.

### Key Entities *(include if feature involves data)*

- **Condition**: one check. It has a kind (compare, flag, carrying, knows, visited, at, unlocked, drawn, remembered value) and the parts that kind needs: sides of a comparison and its operator, a name, a count, a negation.
- **Side**: one side of a comparison: a number, a stat, how many of an item are carried, the turn number, the number of earlier runs, or (where allowed) a dice roll.
- **Connection**: how a condition or group joins the next one: and, or, xor, nand, nor. All five are words of the engine's condition language (FR-012).
- **Group**: an ordered set of conditions and groups, with the connections between them, read as one condition. It may be reversed (none of these / not all of these, or `not (…)` around any group).
- **Condition tree**: the whole field, a top-level group. It maps to and from the text the engine reads.
- **Variable discovery pop-up**: opened from a number field's "use a variable instead". It lists the game's variables by kind, with their descriptions and uses, and lets a new one be defined.
- **Condition screen**: the separate editing screen for one condition field. It shows the condition tree with all its controls, a sentence for the whole condition, and Done and Cancel.
- **Text condition**: a condition kept as written because the builder cannot represent it, with the reason.
- **Calculation**: an amount built from values and arithmetic, with brackets as groups. It maps to and from the text the engine reads, and has a calculation screen.
- **Steps list**: an ordered list of effect lines and "only if" branches, with a steps screen. It maps to and from the list of steps in the file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a 360 × 640 touch screen, an author can build "Coin is at least 2, and any of these: carrying the pass, knowing the gate" in under 60 seconds, typing only the number 2.
- **SC-002**: At least 90% of the conditions in the example game open as checks in the builder, not as text. All of them open without loss.
- **SC-003**: For every condition the builder writes in the tests, including every connection (and, or, xor, nand, nor) and nesting up to four levels, the engine's result equals the builder's stated meaning for all combinations of true and false.
- **SC-004**: Opening and saving every example-game document without changing a condition leaves every file byte-identical.
- **SC-005**: Every kind of check the engine supports is reachable from the builder's list in at most two taps from "+ Add a condition".
- **SC-006**: At 360 px, with conditions nested four levels deep, there is no sideways scroll and every control is at least 44 × 44 CSS px.
- **SC-007**: In a hands-on session, an author who has not read the guide builds a condition with a group and a mixed connection without help, and can explain what it does using the builder's sentence.
- **SC-008**: Every effect amount and every list of steps in the example game opens in its construction screen without loss. Opening and saving without changes leaves every file byte-identical, and for amounts the screens can represent, the engine computes the same values as the calculation screen's sentence says.

## Assumptions

- Conditions, calculated amounts and lists of steps all get their own construction screens (clarification: everything that results in logic or behaviour). Calculations cover the engine's arithmetic (plus, minus, times, divided by, remainder, brackets) and its values. Anything else is kept as editable text.
- Feature 002's effect lines are no longer edited inline on form or flow screens; they live inside the steps screen. 002's `needs` condition lines are replaced by the condition screen. 002's tap-count targets (SC-001, SC-002) are measured again with the pop-ups in place, and recorded.
- "Equal to" between a remembered value and a document or text uses the engine's existing comparison: names are compared loosely, as everywhere in the engine.
- The engine's precedence (and before or) is kept. The builder makes it visible rather than changing it.
- The example game `game-example/files/` is the reference for acceptance tests. The author's games in `Games/` are never read or modified.
- Nothing changes in how existing conditions are evaluated during play. The engine only gains the three new words of FR-012.
- The new words bind like "or" (looser than "and"). Wherever they are mixed with other connections, the builder writes explicit brackets, so a written condition never depends on their precedence.
