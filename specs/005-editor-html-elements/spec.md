# Feature Specification: Editor Visual Elements in HTML

**Feature Branch**: `005-editor-html-elements`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "Make a specification to change the editor to this .html format instead of what it is today." (Constitution v1.4.0, Principle VI: visual elements are defined in .html files instead of being assembled abstractly in parts inside .js files.)

## Context

The player interface already follows Principle VI. Each player element in `elements/` is one .html
file holding its markup in a `<template>`, its styles in a `<style>`, and a short script that only
supplies data and behaviour. Anyone can open `elements/stats.html` and see what the stats panel
looks like.

The editor does not follow it. About 8,000 lines across `editor/**/*.js` build every screen call by
call with a hyperscript helper (`Editor.Controls.h("div", { … }, …)`). That covers the shell and
toolbar, the five detailed views (text, list, header, actions, map), the card, the quick flows, the
pop-ups, the condition, calculation and steps builders, the seekers, and all of Workshop mode (board,
cards, pins, quests, picker, celebrations). Its styles live in two large shared stylesheets. To change
how one control looks, you have to read the JavaScript that builds it and find its rules in a
stylesheet shared by every screen.

This feature moves every editor visual element into its own .html file in `editor/elements/`,
kept apart from the player's `elements/` folder. The editor page itself (`editor/index.html`) stays
the page that holds them and is not turned into an element. **Authors MUST notice no difference.**
Every screen looks, reads and behaves as it does today, on phones and on desktop. The change is
for whoever maintains the editor. They should be able to open one file and see a screen's structure
and styles together, and change it without reading the code that drives it.

Constitution v1.4.0 applies in full. In particular: no build step and no dependencies (I), nothing
lost for authors, phones first, accessibility (II), one implementation per concept (III), tests in
the same change (IV), and files as the source of truth (V).

## Clarifications

### Session 2026-12-28

- Q: Where do the editor's element files live, and does the editor page become an element? → A: In
  `editor/elements/`, apart from the player's `elements/`. The editor page (`editor/index.html`) is
  not turned into an element.
- Q: Should the editor load its .html files with the player's loader or its own? → A: Shared basic
  pieces (loading a file, reading its template, style and script, showing author text safely) are
  used by both; the editor has its own redraw step, which keeps focus and typed text, while the
  player's stays as it is.
- Q: How do we prove each screen is unchanged after it moves? → A: Before an area moves, an automatic
  baseline records what each of its screens shows (text, labels, roles, focus order, which controls
  appear); tests compare against it after the move. Layout is checked by hand at phone and desktop
  width.
- Q: How small is each editor .html file? → A: One file per thing the author sees as one (a view,
  pop-up, quick flow, builder, board, card, pin). A part used in two or more places gets its own
  file; a part used once stays inside its parent's template.

## User Scenarios & Testing *(mandatory)*

The maintainer is the main user of this feature. Authors and players are protected users: for them,
success means nothing changed.

### User Story 1 - Authors notice nothing (Priority: P1)

An author opens a game in the editor after the change and works as before. They use the advanced
editor and Workshop mode, on a phone and on a desktop. Every screen, label, button, message, pop-up and
shortcut is where it was, and it does the same thing. Their files are saved exactly as before.

**Why this priority**: the constitution makes the author experience a pillar. A restructuring that
loses a feature or breaks a layout costs more than it gains.

**Independent Test**: run the full test suite, including the screen baselines recorded before the
move (FR-024), and look at the editor before and after at 360 CSS px with touch and at desktop
width. That covers every view, flow, pop-up and Workshop screen. No difference in content,
behaviour or layout is acceptable.

**Acceptance Scenarios**:

1. **Given** any sample game, **When** each document is opened, edited and saved in every view and
   flow, **Then** the saved files are identical to those saved by the current editor for the same
   edits.
2. **Given** the editor at 360 CSS px wide on a touch screen, **When** every screen is visited,
   **Then** there is no horizontal page scrolling, every touch target is at least 44 × 44 CSS px, and
   the layout matches the current editor.
3. **Given** an author typing in any text field, picker or builder, **When** the screen updates
   around them (problems list, card summary, health meter), **Then** focus, the cursor position and
   any text being typed are kept, as today.
4. **Given** a keyboard-only user or a screen reader, **When** they move through every screen,
   **Then** every control has the same accessible name, role, visible focus state and tab order as
   today.

---

### User Story 2 - See a screen's shape in one file (Priority: P1)

The maintainer wants to change how a part of the editor looks. Example: they want to reorder the
fields of the item quick flow, or restyle a Workshop card. They open that element's .html file. The
structure is readable markup, the styles specific to it are next to it, and the script only says
which data the markup shows and what happens on a tap or a key. They make the change in that one
file and reload.

**Why this priority**: this is the purpose of Principle VI and of this feature.

**Independent Test**: pick any editor screen. Find its file from the screen's name alone. Change a
label, the order of two controls, and one style rule in that file only, and confirm the change shows
in the editor.

**Acceptance Scenarios**:

1. **Given** any visual element of the editor, **When** the maintainer looks for it, **Then** it is
   one .html file in `editor/elements/`, named after what the author sees, with its markup in a
   `<template>` and its own styles in a `<style>`.
2. **Given** any editor .js file, **When** it is read, **Then** it does not assemble markup piece by
   piece. It supplies data, wires events, focus and state, or holds logic with no visuals.
3. **Given** a list or a choice that depends on data (rows of a table, the options of a picker, an
   optional part of a card), **When** the maintainer reads the element, **Then** the loop or choice
   is visible in the template itself.

---

### User Story 3 - Add a new editor element in one place (Priority: P2)

The maintainer adds a new view, pop-up, quick flow step or Workshop pin. They create one .html file
in `editor/elements/`, in the same shape as the existing ones, and register it in the one
documented list. The editor loads it with no other wiring, as a new player element is added today.

**Why this priority**: Principle I requires one-step extension points. It matters once the move is
done, but the move itself delivers most of the value.

**Independent Test**: add a trivial new element (a read-only panel showing the open document's name)
by creating one file and one registration line, and confirm it appears and updates when another
document is opened.

**Acceptance Scenarios**:

1. **Given** the documented way to add an editor element, **When** a new .html file is created and
   registered, **Then** it loads, renders and updates without changes to any other file.
2. **Given** an element file with a mistake (missing file, broken template, script error), **When**
   the editor starts, **Then** the problem is reported in plain words naming the file. The rest of
   the editor keeps working, as the player does for a broken player element.

---

### User Story 4 - Move the editor in safe steps (Priority: P2)

The maintainer moves the editor area by area: shared controls first, then views, flows, builders and
Workshop. After each step the editor is fully usable and every check passes. Moved and unmoved
screens work side by side.

**Why this priority**: 8,000 lines cannot move in one step without risk. Each area must be shippable
on its own.

**Independent Test**: after any single area is moved, run the full suite and check that area in the
real editor at phone and desktop width. Everything passes, and unmoved areas still work.

**Acceptance Scenarios**:

1. **Given** some areas moved and others not, **When** the author uses the editor, **Then** moved and
   unmoved screens work together with no visible seam.
2. **Given** the move is complete, **When** the editor's .js files are searched, **Then** no code
   builds markup piece by piece, and the hyperscript helper is gone.

---

### Edge Cases

- **Typing while the screen updates**: an update that redraws an element must not take focus away,
  move the cursor, close an open picker or drop a half-typed value. Today's editor protects this
  (Principle II, "never lose work").
- **Text that cannot be read yet**: a header value that does not parse must still show exactly as
  typed, in every element that shows it.
- **Author text with markup characters**: names, bodies and values containing `<`, `>`, `&`, quotes
  or `${…}` must show as plain text and never be read as markup.
- **Large games**: with 200 documents, the board, lists, map and seekers must stay as responsive as
  today.
- **Opened from disk**: if the editor is opened from files on disk instead of through `start.bat`,
  its element files cannot load. The editor must say so in plain words, as the player does.
- **Pop-ups over pop-ups**: builders open from pop-ups, and pop-ups open from builders. Stacking,
  focus return on close, and Escape/back behaviour must stay as they are.
- **Drag and drop and gestures**: board cards, pins, list reordering and the map keep their pointer,
  touch and keyboard behaviour.
- **Celebrations and reduced motion**: animated elements keep respecting the reduced-motion setting.
- **Elements that appear in both modes**: an element used by both the advanced editor and Workshop
  mode exists once and is reused, not copied.

## Requirements *(mandatory)*

### Functional Requirements

**Structure**

- **FR-001**: Every visual element of the editor MUST be defined in its own .html file in
  `editor/elements/`, separate from the player's `elements/` folder. Subfolders (for example for
  Workshop pins or quick-flow steps) MAY group related elements. The editor page
  (`editor/index.html`) stays the page that loads them and is not itself an element; its fixed markup
  (the toolbar's buttons, dialogs, hidden inputs) stays there. That covers the parts of the shell that
  change with the game (document list, tabs, problems), each view, the card, each quick flow and its steps,
  each pop-up, the condition, calculation and steps builders, the seekers and pickers, and every
  Workshop screen, card, pin, quest note and celebration. Each file holds the element's markup in a
  `<template>`, the styles specific to it in a `<style>`, and a script.
- **FR-002**: An element's script MUST only supply the data its template shows and wire behaviour
  (events, focus, state, calls into editor logic). It MUST NOT assemble markup piece by piece.
- **FR-003**: Loops and choices that depend on data MUST be written in the template.
- **FR-004**: Editor logic with no visuals MUST stay in .js files and keep its current tests. That
  covers history, drafts, references, the schema, summaries, words, facts, health, badges, quests,
  layout and writing files.
- **FR-005**: Each element file MUST open with a comment saying what the author sees and does there,
  as player element files do.
- **FR-006**: Styles shared by many elements (colours, spacing, typography, common controls) MUST
  stay in one shared place. Styles used by only one element MUST move into that element's file.
  No rule may be duplicated across element files.
- **FR-007**: Each element file MUST be one thing the author sees as a whole: a view, the card, a
  quick flow, a pop-up, a builder, a seeker or picker, a changing part of the shell, or a Workshop board, card, pin,
  quest note or celebration. A part used in two or more places (a picker, a field row, a card part)
  MUST be its own element file, defined once and included where needed. A part used in only one
  place MUST stay inside its parent's template, not in a file of its own.

**Loading and rendering**

- **FR-008**: The basic pieces of handling an element file MUST exist once and be shared by the
  player and the editor (Principle III): loading the file, reading its template, style and script,
  and showing author text safely. The editor MUST have its own redraw step, built on those pieces,
  that meets FR-011. The player's redraw MUST stay as it is, and player elements MUST keep working
  unchanged.
- **FR-009**: Adding an editor element MUST take one new .html file and one entry in one documented
  list (Principle I).
- **FR-010**: Author text placed in a template MUST always be shown as text, never read as markup.
- **FR-011**: Redrawing an element MUST keep focus, the cursor position and selection, open pickers,
  and values being typed. Nothing the author is doing may be interrupted.
- **FR-012**: A missing or broken element file MUST be reported in plain words naming the file. The
  rest of the editor keeps working.
- **FR-013**: The project MUST still need no build step and no dependencies.

**No change for authors**

- **FR-014**: Every editor screen MUST show the same content, labels and messages, in the same order
  and layout, as before the change, at 360 CSS px and at desktop widths.
- **FR-015**: Every interaction MUST behave as before: taps, keyboard shortcuts, drag and drop,
  gestures, undo and redo, pop-up stacking, focus return, Escape/back, and the switch between
  Workshop mode and the advanced editor.
- **FR-016**: Accessible names, roles, states, visible focus and tab order MUST be the same as
  before.
- **FR-017**: Saving MUST produce byte-identical files to the current editor for the same edits.
  Drafts and the author profile MUST keep their current content and stay out of saves, ZIPs, checks
  and play (Principle V).
- **FR-018**: With a 200-document game, the editor MUST be at least as responsive as before.

**Migration and checks**

- **FR-019**: The move MUST be deliverable area by area. After each area the editor MUST be fully
  usable and every check MUST pass, with moved and unmoved areas working together.
- **FR-020**: When the move is complete, no editor .js file may build markup piece by piece, and the
  hyperscript helper MUST be removed.
- **FR-021**: The existing editor and Workshop UI tests MUST keep passing. They may be updated only
  where they rely on how markup was built, not on what the author sees. Each moved area MUST add a
  check that its element file loads and renders.
- **FR-022**: An automated check MUST fail if markup is assembled piece by piece in an editor .js
  file, so the rule holds after the move.
- **FR-023**: GUIDE.md, or the maintainer notes it points to, MUST describe how editor elements are
  organised and how to add one.
- **FR-024**: Before an area is moved, a baseline MUST be recorded of what each of its screens shows
  in every state the tests reach: visible text, accessible names and roles, states, focus order and
  which controls are present. After the move, automated tests MUST match the baseline exactly. A
  difference may be accepted only when the baseline captured how markup was built rather than what
  the author sees, and the reason is noted in the change.

### Key Entities

- **Editor element**: one thing the author sees in the editor (a view, a pop-up, a card, a quick-flow
  step, a Workshop pin). It is defined by its markup, its own styles and a script that gives it data
  and behaviour, and it is identified by a name that matches what the author sees.
- **Element list**: the one documented list of the editor elements the editor loads, all of them
  in `editor/elements/`.
- **Shared styles**: the look common to all editor elements (colours, spacing, type, common
  controls), kept in one place.
- **Editor logic**: everything in the editor that does not draw: history, drafts, references,
  summaries, workshop facts, health, quests, badges, writing files. It is unchanged by this feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the editor's visual elements are .html files. No editor script assembles
  markup piece by piece, and the automated check confirms it.
- **SC-002**: The full test suite passes after every migrated area and at the end, with zero
  sample-game problems and a byte-identical editor round-trip.
- **SC-003**: Every moved screen matches its recorded baseline (FR-024) in 100% of the states the
  tests reach. A manual look at 360 CSS px with touch and at desktop width finds no layout
  difference.
- **SC-004**: The maintainer can find the file for any named editor screen in under 30 seconds. They
  can change one of its labels, its control order or a style rule by editing only that file.
- **SC-005**: A new editor element can be added by creating one file and one list entry, in under
  10 minutes.
- **SC-006**: Opening a document, switching views and opening a pop-up in a 200-document game feel as
  immediate as before. Measured times are no more than 10% slower than the current editor.
- **SC-007**: Typing in every text field and builder while updates happen around it loses no
  character, focus or cursor position in any test.

## Assumptions

- The player's element file shape (`<template>`, `<style>`, `<script>`) is the model for editor
  element files. Loading and reading those files is shared with the player. What only the editor
  needs (keeping focus while typing, one element inside another, pop-up stacking) lives in the
  editor's own redraw step, not in the player's.
- The editor's look is kept exactly. Visual improvements, new features and renaming of anything
  authors see are out of scope.
- Editor logic that does not draw is not rewritten. It is only called from element scripts instead
  of from the code that built markup.
- Workshop mode (feature 004) is in scope as a whole, including work in progress on that feature at
  the time this one starts.
- Delivery is area by area (shared controls, then views and card, then flows and builders, then
  Workshop). The plan sets the exact order.
- The maintainer works alone. Self-review against the constitution's review list counts.

## Dependencies

- Constitution v1.4.0, Principle VI.
- The basic pieces of the player's element handling in the engine, shared with the editor (FR-008).
- The existing editor and Workshop test suites, used as the before/after reference (FR-021).

## Out of Scope

- Any visible change to the editor, including fixing the known desktop-first layout gaps. They stay
  tracked separately.
- Changes to the player interface. Sharing the basic pieces of element handling MAY move code, but
  MUST leave player elements working unchanged.
- Changes to the game file format.
