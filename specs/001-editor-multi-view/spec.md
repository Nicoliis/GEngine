# Feature Specification: Editor Multi-View

**Feature Branch**: `001-editor-multi-view`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Editor multi-view redesign for the GEngine editor. The editor works only in the most rudimentary sense: it exposes the capabilities but is as hard to follow as the raw text, or harder, because it forces a single view showing every property of a file at once. Goal: let authors compose loosely connected parts of a game into a cohesive whole by giving each document several views, each focused on one aspect: plain text; header with fixed and optional attributes separated; actions with their restrictions and steps, supported by a flag-seeker, a stat-seeker and similar seekers; a graph of connected places that can be navigated by clicking. Files remain the source of truth, and existing games must keep meaning exactly the same after edits."

## Context

A game is a folder of text documents. Each document has a header (its attributes and logic) and prose. Documents refer to each other only by name: a road names the events it draws from, an action sets a flag that another document reads, an effect changes a stat defined in a third file. The engine turns these documents into a playable game correctly. The difficulty is authoring. Today the editor shows every property of a document in one long form, so the author still has to remember, by name, every flag, stat, place and item that lives in other files.

This feature gives each document several **views**, each focused on one aspect. It also adds **seekers**: pickers that know every flag, stat, item, lore entry and place in the game, and show where each one is used. With these, an author can connect loose parts into a coherent game without holding the whole game in their head.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Switch between focused views of one document (Priority: P1)

An author opens a document and sees a row of views for it. Only the views that make sense for that document are offered. The author switches between them freely, and an edit made in one view appears in the others immediately. The views are:

- **Text**: the whole file as written, for edge cases.
- **Header**: the document's attributes.
- **Actions**: what the player can do here, and what each action causes.
- **Map**: the places this document connects to.

**Why this priority**: Every other part of this feature lives inside a view. Splitting the single long form into focused views is, on its own, the biggest gain in clarity.

**Independent Test**: Open documents of each type (place, scene, item, stat, lore, list, game) in the example game. Check which views are offered for each. Make an edit in one view, switch to another, and check that the edit is visible there and that the saved file reflects it.

**Acceptance Scenarios**:

1. **Given** a place with actions and connections, **When** the author opens it, **Then** the Text, Header, Actions and Map views are offered.
2. **Given** a stat document, **When** the author opens it, **Then** the Actions and Map views are not offered, because a stat has neither.
3. **Given** the author changed a value in the Header view, **When** they switch to the Text view, **Then** the file text shows the new value.
4. **Given** the author typed a header in the Text view that cannot be read, **When** they try to switch to another view, **Then** they are told what is wrong and where, the structured views stay unavailable until it is fixed, and their text is kept exactly as typed.
5. **Given** the author last used the Actions view, **When** they open another document of the same type, **Then** it opens in the Actions view.
6. **Given** a document that is opened and saved without any change, **When** the file on disk is compared with the original, **Then** it is identical, byte for byte.

---

### User Story 2 - Edit actions with seekers instead of typed names (Priority: P1)

An author builds or edits an action in the Actions view. An action has a label, its restrictions and its steps:

- **Restrictions**: when it is available, the message shown when it is not, whether it can be used only once, and whether it uses a turn.
- **Steps**: the effects, in order, including conditional branches.

Whenever a step or restriction refers to a flag, a stat, an item, a lore entry or a place, the author picks it from the matching seeker instead of typing its name.

The **flag-seeker** lists every flag in the game. When the author highlights one, before confirming, it shows every place in the game that sets it, clears it and checks it, so they can see what the choice will connect to. The author can also type a new flag name.

The **stat-seeker** lists every stat with its current limits and its description (the prose of the stat's own document). The author picks a stat, chooses whether the step adds to it or sets it, and gives the amount. The amount can be a number, dice, or a calculation.

**Why this priority**: Wrong or forgotten names are the main source of broken links between documents. Showing every use of a flag or stat at the moment of choosing is what lets an author see how loose parts fit together.

**Independent Test**: In the example game, add an action to a place that requires a flag, changes a stat and moves the player to another place, without typing any name by hand. Then confirm that the problems list stays empty and that the action works in play test.

**Acceptance Scenarios**:

1. **Given** the example game is open, **When** the author opens the flag-seeker, **Then** every flag that is set, cleared or checked anywhere in the game is listed, each with how many times it is set, cleared and checked.
2. **Given** the flag-seeker is open, **When** the author highlights a flag without confirming, **Then** they see each document and action that sets it, clears it and checks it, and the current step is not changed yet.
3. **Given** a flag is highlighted in the seeker, **When** the author follows one of its uses, **Then** the editor opens that document in the view where that use lives, and the step being edited keeps what it had.
4. **Given** a flag that is checked somewhere but never set, or set but never checked, **When** the flag-seeker lists it, **Then** it is marked as a likely mistake.
5. **Given** the stat-seeker is open, **When** the author highlights a stat, **Then** its description, starting value, limits and display are shown, together with where it is changed and where it is checked.
6. **Given** the author chose a stat, "add" and the amount "-1d4" in the stat-seeker, **When** they confirm, **Then** the step changes that stat by that amount, and the step reads in plain words, for example "Take away 1d4 from Food".
7. **Given** an action whose availability condition mentions flags and stats, **When** it is shown in the Actions view, **Then** each flag and stat in the condition can be opened in its seeker, and the condition is also described in plain words.
8. **Given** an action with conditional branches nested two levels deep, **When** it is shown in the Actions view, **Then** each branch is visibly nested, and steps can be added, removed and reordered at every level.

---

### User Story 3 - Read and edit the header as fixed and optional attributes (Priority: P2)

In the Header view, the author sees the document's attributes in two groups:

- **Fixed**: the attributes that define what the document is for its type. Example: for a stat, its starting value, limits and display; for a place, its connections.
- **Optional**: attributes that can be added when needed, such as when it joins the run, tags, an availability condition, or the reactions to entering a place or gaining an item. These are offered as additions rather than shown empty.

The author's own custom attributes appear in a third group. Any attribute that names another document uses the matching seeker. Any attribute that draws from a bag shows what the bag holds.

**Why this priority**: The header holds the logic that ties documents together. Separating what a type must have from what it may have makes a document's role readable at a glance. The single form already shows these fields, so this improves an existing capability rather than adding a missing one.

**Independent Test**: Open one document of each type in the example game. Check that each attribute appears in the right group, that adding and removing an optional attribute works, and that the file stays identical when nothing is changed.

**Acceptance Scenarios**:

1. **Given** a stat document, **When** the author opens the Header view, **Then** its starting value, minimum, maximum and display appear as fixed attributes, even if some are missing from the file. Missing ones show the value the engine will use.
2. **Given** a place without a step, tags or availability condition, **When** the author opens the Header view, **Then** those appear as optional attributes that can be added, not as empty fields.
3. **Given** an attribute whose value draws from a bag, such as `adjacent: /drawuniquefrom(sections, 2)`, **When** it is shown, **Then** the author sees which bag it draws from, how many it draws, and the bag's current members.
4. **Given** a document with an attribute the editor does not recognise, **When** the Header view is shown, **Then** the attribute appears under the author's own attributes, can be edited as text, and is never dropped.
5. **Given** the author changes the document's type, **When** the Header view redraws, **Then** the fixed attributes of the new type are shown, and the values that no longer apply stay listed as kept attributes until the author removes them.

---

### User Story 4 - See and walk the map of connected places (Priority: P2)

For a place, a scene, or any document that connects to places or sends the player somewhere, the Map view shows a graph:

- **Nodes**: the current document and the places and scenes it links to.
- **Links**, each with its kind and direction:
  - connections both ways and one-way exits
  - "goes to" steps inside actions and reactions
  - entrances to sections

Clicking a node makes it the centre, so the author can walk from place to place as a player would. Opening a node takes the author to that document.

**Why this priority**: The structure of a journey is invisible in flat files. A map is the clearest way to check that the places of a game join up, with no unreachable places and no dead ends. It depends on links being known, but not on the other views.

**Independent Test**: Open the village of the example game in the Map view. Walk from the village to the road, the gate, the woods and the hollow using only clicks on the map. Confirm that every link shown exists in the files, and that every place link in the files is shown.

**Acceptance Scenarios**:

1. **Given** a place connected to two others both ways and with one one-way exit, **When** the Map view is shown, **Then** the three links are drawn, and the one-way exit is visibly directional.
2. **Given** an action that goes to a fixed place, **When** the Map view is shown, **Then** that place appears, linked by a "goes to" link labelled with the action's text.
3. **Given** a step that goes to a place drawn at random from a bag, such as `go: /drawuniquefrom(events)`, **When** the Map view is shown, **Then** the bag appears as one node marked as random. The author can expand it to see each possible destination as a possible link.
4. **Given** the author clicks a linked place on the map, **When** the map redraws, **Then** that place is the centre and its own links are shown. A breadcrumb of the places walked through lets the author step back.
5. **Given** a place that no other document links to and that is not the start, **When** it is shown in the Map view, **Then** it is marked as unreachable.
6. **Given** a place link whose condition (access, hidden, or the action's availability) depends on flags or stats, **When** the author hovers over or selects the link, **Then** the condition is shown in plain words.

---

### User Story 5 - Seekers for items, lore, places and permanent unlocks (Priority: P3)

The seeker pattern of Story 2 also covers items, lore entries, places and scenes, and permanent unlocks. Each seeker lists every entity of its kind with its name and description. When the author highlights one, it shows where the entity is given, taken, taught, visited or checked. A seeker can also be opened on its own from the editor's toolbar, to survey the whole game, without editing a step.

**Why this priority**: These follow the same pattern as the flag and stat seekers. They add consistency and complete the picture, but flags and stats are where authors lose track most.

**Independent Test**: Open the item-seeker on its own in the example game. Confirm that every item is listed with where it is given, taken, used and checked, and that following a use opens the right document.

**Acceptance Scenarios**:

1. **Given** the item-seeker is opened from the toolbar, **When** the author highlights an item, **Then** they see where it is given, where it is taken, and every condition that checks for it.
2. **Given** a step that gives an item, **When** the author edits which item, **Then** the item-seeker opens, and confirming a choice replaces the item in that step only.
3. **Given** a lore entry that is never taught and never linked from prose, **When** the lore-seeker lists it, **Then** it is marked as unreachable.

---

### Edge Cases

- **Header cannot be read** (for example, after an edit in the Text view): the structured views are unavailable for that document, the reason and the line are shown, and the text is kept exactly as typed.
- **Names built at play time** (for example `flag: {{rumour}}-heard`, or `go: {{next}}`): seekers and the map show these as "decided during play" entries with the expression. They are not hidden and not reported as missing.
- **Same name, different folders**: when two documents share a name, seekers show both with their folders, and confirming a choice writes a name that means only the chosen one.
- **Names written differently**: flags and stats that differ only in capitals, spaces, dashes or underscores (`leg2a`, `Leg-2a`) are one entry, because the engine treats them as the same.
- **Stats that are not in the run**: a stat document without a step is listed with a warning that the engine will not count it.
- **Large maps**: when the current place has many links, the map stays readable. Links beyond a readable number are grouped, and expanded on request.
- **Cycles in the map**: a place that links back to an earlier place is drawn once. Walking a cycle does not grow the breadcrumb without bound.
- **Comments in a header**: a header that is not changed keeps its comments. When a value changes, the author is warned the first time that rewriting the header removes its comments.
- **Lists**: a document that is only a list of lines offers the Text view and a list view, and no Header, Actions or Map view.
- **game.md**: the game's own document offers Text, Header (title, start, theme, interface words, results) and Actions (actions offered everywhere). Its Map is centred on the start.

## Requirements *(mandatory)*

### Functional Requirements

**Views**

- **FR-001**: The editor MUST offer, for each document, a set of views chosen from Text, Header, Actions, Map and List, showing only those that apply to the document. The applicable views are listed under Key Entities, Document view.
- **FR-002**: All views of a document MUST read and write the same single document. An edit in any view MUST be reflected in every other view and in the saved file, with no separate copy that could disagree.
- **FR-003**: The Text view MUST show and edit the complete file. While the header cannot be read, the editor MUST keep the text exactly as typed, show the reason and line, and make the other views unavailable for that document.
- **FR-004**: The editor MUST remember the last view used for each document type during the session, and open documents of that type in it.

**Header view**

- **FR-005**: The Header view MUST group attributes into fixed attributes for the document's type, optional attributes, and the author's own attributes.
- **FR-006**: Fixed attributes MUST always be shown. When one is absent from the file, the value the engine will use MUST be shown.
- **FR-007**: Optional attributes that are absent MUST be offered as additions, not shown as empty fields. Removing one MUST remove it from the file.
- **FR-008**: Attributes the editor does not recognise MUST be shown and editable as text, and MUST never be lost.
- **FR-009**: Any attribute whose value names other documents, flags or stats MUST use the matching seeker. Any attribute that draws from a bag MUST show the bag, how many are drawn, any tag filter, and the bag's members.

**Actions view**

- **FR-010**: The Actions view MUST show each action with its label, its restrictions (availability condition, message when unavailable, once only, free) and its ordered steps, including nested conditional branches at any depth.
- **FR-011**: Authors MUST be able to add, remove and reorder actions, and add, remove and reorder steps at every nesting level.
- **FR-012**: Each condition MUST be shown both as written and in plain words, with each flag, stat, item, lore entry and place in it openable in its seeker.
- **FR-013**: Each step MUST be summarised in plain words, for example "Take away 1d4 from Food" or "Remember: leg2a".
- **FR-014**: The Actions view MUST also cover the other lists of steps a document can have: entering a place, entering for the first time, after each decision, when chosen, when used, when gained, and when a stat reaches its minimum.

**Seekers**

- **FR-015**: The editor MUST provide seekers for flags, stats, items, lore entries, places and scenes, and permanent unlocks.
- **FR-016**: Each seeker MUST list every entity of its kind found anywhere in the game, filterable by typing. Entries whose names differ only in capitals, spaces, dashes or underscores MUST be listed as one.
- **FR-017**: Highlighting an entry, before confirming it, MUST show every use of it in the game, grouped by kind of use. For flags the kinds are set, cleared and checked. For stats they are added to, set, checked, and changed by carried items. Each use MUST name its document and, where it applies, its action.
- **FR-018**: Following a use MUST open that document in the view where the use lives. Following a use MUST NOT change the step being edited.
- **FR-019**: Confirming an entry MUST write its name into the step or attribute being edited, using a name that refers only to that entity.
- **FR-020**: The flag-seeker MUST accept a new flag name. It MUST mark flags that are checked but never set, and flags that are set but never checked.
- **FR-021**: The stat-seeker MUST show each stat's description (the prose of its document), starting value, limits and display. It MUST let the author choose "add" or "set" and an amount that may be a number, dice or a calculation.
- **FR-022**: The item, lore and place seekers MUST show each entity's name and description, and MUST mark entities that nothing gives, teaches or leads to.
- **FR-023**: Every seeker MUST also be available on its own, outside any step, to survey that kind of entity across the whole game.
- **FR-024**: Names that are only decided during play MUST be listed as such, with their expression, and MUST NOT be reported as missing.

**Map view**

- **FR-025**: The Map view MUST show the current document and the places and scenes it links to. Each link MUST show its kind (both ways, one way, goes to, entrance) and its direction.
- **FR-026**: A "goes to" link MUST be labelled with the action or reaction it comes from.
- **FR-027**: A link to a place drawn at random from a bag MUST appear as one random node, expandable to each possible destination.
- **FR-028**: Selecting a node MUST make it the centre of the map. A breadcrumb MUST record the walk and allow stepping back. Opening a node MUST take the author to that document.
- **FR-029**: Places that cannot be reached from the start, and places with no way onward or back, MUST be marked.
- **FR-030**: A link that depends on a condition MUST show that condition in plain words when selected.

**Safety of the files**

- **FR-031**: The editor MUST read and check documents with the engine's own reader and checker, so that what it shows matches what the game will do.
- **FR-032**: A document's header MUST be rewritten only when one of its values changes. An unchanged document MUST be saved byte for byte as it was.
- **FR-033**: After any edit made through the views, the document MUST mean the same to the engine as the values shown in the views. Opening, editing and saving MUST NEVER change the meaning of values the author did not touch.
- **FR-034**: The problems list MUST stay visible from every view, and each problem MUST open its document in the view where the problem lives.

### Key Entities *(include if feature involves data)*

- **Document**: one file of the game. It has a type (page, place, scene, item, stat, lore, list or the game itself), a header of attributes, and prose. It is the only source of truth. Views and seekers are ways of looking at documents.
- **Document view**: a focused way of showing and editing one aspect of a document:
  - **Text**: every document.
  - **Header**: every document except lists.
  - **Actions**: documents that have actions or any list of steps.
  - **Map**: places, scenes, sections, game.md, and any document that connects to places or sends the player somewhere.
  - **List**: list documents.
- **Attribute group**: fixed attributes, which define the document's type; optional attributes, which the engine understands and can be added; and the author's own attributes.
- **Action**: a choice offered to the player, with a label, restrictions (availability, message when unavailable, once only, free) and ordered steps.
- **Step (effect)**: one thing that happens, such as say, change a stat, give or take an item, teach lore, go somewhere, set or clear a flag, keep a value, unlock, end, or a conditional branch with its own steps.
- **Reference**: a place where a document names a flag, stat, item, lore entry, place, scene, unlock or bag. Each reference has a kind of use (sets, clears, checks, changes, gives, takes, teaches, leads to) and a location (document, and action or attribute).
- **Seeker**: a picker for one kind of entity that lists every entity of that kind with its description, shows all of its references before a choice is confirmed, and writes the chosen name.
- **Map link**: a connection between two places or scenes, with a kind (both ways, one way, goes to, entrance), a direction, an optional condition, and an optional source action. A link may point to a bag of possible destinations.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For any flag or stat in the example game, an author can list every place it is set, cleared, changed or checked in under 15 seconds, without opening any file by hand.
- **SC-002**: An author can add an action that requires a flag, changes two stats and moves the player to another place, without typing any name by hand, in under 2 minutes. The problems list shows no new problem afterwards.
- **SC-003**: Opening and saving each document of the example game, without changes, leaves every file byte-identical. Changing one value in each leaves every other value with the same meaning to the engine.
- **SC-004**: From the village of the example game, an author can reach every place it connects to directly or indirectly using only the map, in at most one click per step of the journey.
- **SC-005**: Switching between views of a document shows the new view without noticeable delay, in under half a second, for games of at least 200 documents.
- **SC-006**: Every flag that is checked but never set, or set but never checked, in the example game or in a set of documents with deliberate mistakes is marked by the flag-seeker. No correctly paired flag is marked.
- **SC-007**: In a hands-on session, an author who did not write the game can explain how a chosen place connects to the rest of the game (what leads there, what it requires, where it leads) in under 3 minutes using only the views.

## Assumptions

- The editor remains a tool for one author working on their own computer. Collaboration, accounts and permissions are out of scope.
- The engine's file format and behaviour do not change for this feature. The views only present what the engine already understands.
- The Map view is for seeing and walking connections. Connections are created and changed in the Header and Actions views, not by drawing on the map, in this version.
- Undo and redo beyond what the text boxes already offer are out of scope for this version. Saving remains explicit.
- "Every flag defined in the game" means every flag that appears anywhere: set, cleared or checked. Flags have no separate definition in the game files.
- A stat's "info" is the prose written under the header of the stat's own document.
- Fixed attributes per type follow the engine's guide:
  - Place: connections, access.
  - Scene: choices, what the choice is kept as.
  - Item: kind, button text.
  - Stat: start, minimum, maximum, display.
  - Lore: none beyond name.
  - Game: title, start.
- Existing capabilities of the editor are kept: opening a folder or ZIP, creating, renaming and deleting documents, saving to the folder or downloading a ZIP, the problems list and play test.
- A purpose-written example game, versioned in the repository at `game-example/`, is the reference material for acceptance tests and walkthroughs. It covers every feature the views, seekers and map handle.
- The author's own games in `Games/` are local and private. They are never tracked, read or modified by this feature, its tests or its walkthroughs.
