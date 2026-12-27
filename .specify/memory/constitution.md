<!--
Sync Impact Report
- Version change: 1.3.0 → 1.3.1 (PATCH: the author-profile list names the quests done or skipped,
  which the writer's rank is counted from. They are ids only, so it is a clarification within the
  existing exception. Earlier, 1.2.0 → 1.3.0 (MINOR) added the author-profile exception itself)
- Modified principles:
  - V. Files Are the Source of Truth: added "Author profile" exception; stated that anything about a
    game (quests, health, badges' conditions) is derived from its files, never stored per game
- Modified sections:
  - Technical Constraints → Storage: the author profile joins player saves and unlocks in the browser
  - Development Workflow and Quality Gates → Reviews: also confirm the author profile holds no game
    content and stays out of saves, ZIPs, checks and play
- Added sections: none
- Removed sections: none
- Templates checked:
  - .specify/templates/plan-template.md: ✅ its Constitution Check reads this file at run time
  - .specify/templates/spec-template.md: ✅ no conflict
  - .specify/templates/tasks-template.md: ✅ no conflict
- Deferred TODOs: none
- Effect on open work: specs/004-workshop-mode no longer depends on a pending amendment; its
  author profile (FR-018) is within the new exception.
- Known gaps (unchanged from 1.2.0): the editor layout is desktop-first; the player has not been
  checked at phone width; start.bat serves on 127.0.0.1 only.
-->

# EngineHTML (GEngine) Constitution

## Core Principles

### I. Maintainability First (pillar)

The engine, the player interface and the editor MUST stay small, readable and changeable by
one person without tooling.

- The project MUST run with no build step and no runtime dependencies: plain HTML, CSS and
  JavaScript served as-is.
- The three parts keep strict boundaries:
  - **Engine** (`engine/`): game rules only. It MUST NOT touch the page.
  - **Player interface** (`elements/`): one element per file.
  - **Editor** (`editor/`): authoring. It MUST reuse the engine's reader, checker and run
    logic, never a copy of them.
- Extension points MUST stay one-step: a new command, effect or visual element is added in one
  documented place.
- Each module states its purpose in a header comment. Comments explain *why*. Names say *what*.
- Every new abstraction, file or dependency MUST be justified in the plan by a concrete current
  need. Speculative generality is rejected.

**Rationale**: the project's value is that anyone can open a file and understand it. Complexity
that needs tooling or tribal knowledge to follow erodes that faster than any feature adds value.

### II. Rich Author and Player Experience (pillar)

The people who write and play games come first, and the interface MUST do the remembering for
them.

- **Speak the author's language.** Every message, label and problem MUST be in plain words, say
  where the problem is, and say what to do. Internal terms, stack traces and raw values MUST NOT
  reach the author or player.
- **Never make authors type what the editor knows.** Names of documents, flags, stats and items
  MUST be pickable. The editor MUST show where each thing is used before a choice is confirmed.
- **Never lose work.** Unsaved edits MUST be protected. Text that cannot be read yet MUST be kept
  exactly as typed. Saving MUST NOT silently overwrite changes made on disk.
- **Immediate feedback.** Edits MUST be reflected in every view and in the problems list without
  a manual refresh. Each problem MUST lead to the place that causes it.
- **Focused views over long forms.** Each view shows one aspect of a document. Controls appear
  when they apply and stay out of the way when they do not.
- **Mobile first, desktop close behind.** Phones and touch are the primary target; desktop is a
  close second and MUST stay fully supported.
  - Every screen is designed and laid out for a phone held upright first, then widened for
    desktop.
  - Every feature MUST be fully usable on a touch screen 360 CSS px wide, with no horizontal
    scrolling of the page.
  - Touch targets MUST be at least 44 × 44 CSS px.
  - Hover, right-click and keyboard shortcuts MAY add convenience but MUST NOT be the only way to
    see or do anything.
  - When phone and desktop needs conflict, the phone wins, unless the cost to desktop is large;
    that trade-off is recorded in the plan.
- **Accessible by default.** Every control MUST be usable by keyboard and have a visible focus
  state and an accessible name. Colour MUST NOT be the only carrier of meaning.

**Rationale**: the game files are already powerful. What authors lack is a way to see and
connect loose parts. The experience is the product, not decoration. Phones come first because
that is where most people will play and, increasingly, write; a layout that works on a small
touch screen usually widens well, while the reverse rarely holds.

### III. Code Quality and Coherence

Code across the engine, interface and editor MUST read as one consistent codebase.

- One concept, one implementation:
  - Name comparison (case, spaces, dashes and underscores are ignored), header parsing,
    expression reading and reference resolution live in the engine and are reused everywhere.
- Functions do one thing. When a function grows past one screen, it MUST be split or justified.
- Author mistakes and engine failures MUST be distinguished. Author mistakes are reported in the
  problems list and play continues. Engine failures are logged and surfaced, never swallowed.
- Existing style is the standard: modules wrapped in their own scope, a single global namespace
  per part (`Engine`, `UI`, `Editor`), and no implicit globals.
- Dead code, commented-out code and debugging output MUST NOT be committed.

**Rationale**: drift between parts, such as an editor that reads a header differently from the
engine, produces bugs that are invisible until an author's game breaks.

### IV. Tests Keep the Parts Coherent

Automated checks MUST prove that the engine, the games and the editor still agree.

- A test suite MUST run in a browser with no install. It MUST cover at least:
  - **Engine units**: header reader, expressions, commands, effects, and what the problems list
    reports.
  - **Sample games**: each loads with zero problems, and many seeded random runs finish with no
    engine failure and no dead end.
  - **Editor round-trip**: opening and saving every sample document without changes leaves it
    byte-identical. Rewriting any header keeps the meaning of every value.
- The sample games used as fixtures MUST be version-controlled.
- Every bug fix MUST add a test that fails without the fix.
- New engine behaviour and new editor views MUST ship with tests in the same change.

**Rationale**: the parts are coupled only through text. Tests are the one place where that
coupling is checked on every change instead of discovered by an author.

### V. Files Are the Source of Truth

The game's text files are the only persistent state of a game. Every tool MUST respect them.

- The editor MUST NOT keep game data anywhere the files do not reflect. Views, seekers and maps
  are derived from the files.
- A document's header MUST be rewritten only when one of its values changes. An unchanged
  document MUST be saved byte for byte as it was.
- Unknown attributes MUST be preserved. Values the author did not touch MUST NOT change meaning.
- **Unfinished elements (drafts)** are the one exception to "nothing outside the files". An element
  whose quick flow is not finished MAY be kept in the browser, per game, so it survives reloads.
  A draft MUST NOT be written to the game folder or included in a ZIP, and MUST NOT take part in
  the problems list, the index of references or play test. It MUST be removed once it is finished
  (at which point it becomes a file like any other) or discarded. Finished documents live only in
  the files.
- **Author profile** is the other exception. The editor MAY keep, per browser, one profile per
  author shared by all games. It holds only:
  - the tools the author has unlocked;
  - the quests the author has completed or skipped (their ids only);
  - the badges earned, each with the game's title and the date first earned;
  - the editor mode used last, and the choice between board and stack view.

  The profile MUST hold no game content. It MUST NOT be written to a game folder or included in a
  ZIP, and MUST NOT affect play, the problems list, the index of references or what any file means.
  Losing it MUST NOT affect any game: at most it resets what the editor offers and the badges shown.
- Anything about a particular game (whether a quest is done, how healthy the game is, whether a
  badge's condition is met) MUST be derived from its files each time, never stored per game.
- The game file format is a public contract with authors. Breaking it requires:
  - a MAJOR change note in GUIDE.md, and
  - a migration path, or the editor reporting the old form in plain words.

**Rationale**: authors may edit by hand, in the editor, or both. Trust depends on the editor
never surprising them in their own files. Drafts are allowed because on phones reloads and app
switches are common and Principle II forbids losing work; keeping them out of the folder means the
game never sees a half-built element. The author profile is allowed because unlocks and badges are about the
author, not a game; keeping it free of game content means no game ever depends on it.

## Technical Constraints

- **Runtime**: a modern browser, served by the bundled local server (`start.bat`). Opening files
  directly from disk is not supported and MUST say so in plain words.
- **Devices**: phones (360–430 CSS px wide, upright, touch) are the primary target; tablets and
  desktops (1024 CSS px and wider, mouse and keyboard) MUST also be fully supported. Layouts MUST
  adapt to the screen width, not to the kind of device.
- **Browser features**: writing back to a folder may use browser features available only in
  Chrome and Edge. Every other browser MUST get a working fallback (ZIP download), which is also
  the path on phones.
- **Storage**: player saves and unlocks, editor drafts and the author profile stay in the browser. No network calls, accounts or
  telemetry.
- **Performance**: the editor MUST stay responsive with games of at least 200 documents.
  Switching views and updating the problems list MUST feel immediate.
- **Documentation**: GUIDE.md is the author reference. Any change to the file format, effects,
  commands or editor workflow MUST update it in the same change.

## Development Workflow and Quality Gates

- Work follows Spec Kit: specify → (clarify) → plan → tasks → implement.
  - Every plan MUST pass a Constitution Check against the five principles.
  - Any deviation MUST be recorded with its justification in the plan's complexity table.
- **Before merging into `main`**:
  1. The full test suite passes.
  2. All sample games load with zero problems.
  3. The editor round-trip check passes.
  4. Any user-facing change has been tried in the real player or editor, not only in tests:
     first at phone width (360 CSS px) with touch, then on desktop.
- **Reviews** (self-review counts for a solo project) MUST confirm:
  - part boundaries are respected (Principle I);
  - messages are in plain words, and the phone layout works before the desktop one (Principle II);
  - nothing is duplicated from the engine (Principle III);
  - tests were added (Principle IV);
  - no file is rewritten unnecessarily, drafts stay out of saves, checks and play, and the author
    profile holds no game content and stays out of saves, ZIPs, checks and play (Principle V).

## Governance

This constitution takes precedence over other practices and guidance in the repository. When it
conflicts with a plan, task or habit, the constitution wins until it is amended.

- **Amendments**: any change MUST be made through `/speckit-constitution`, recorded with a Sync
  Impact Report, and accompanied by updates to any dependent template or guide it affects.
- **Versioning** follows semantic versioning:
  - MAJOR: removal or redefinition of a principle.
  - MINOR: a new principle or section, or materially expanded guidance.
  - PATCH: wording and clarifications.
- **Compliance**: each plan's Constitution Check and each review verifies these principles.
  Known gaps between the codebase and this constitution MUST be tracked as work items, not
  silently accepted.

**Version**: 1.3.1 | **Ratified**: 2026-12-24 | **Last Amended**: 2026-12-27
