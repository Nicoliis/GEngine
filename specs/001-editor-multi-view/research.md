# Research: Editor Multi-View

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-24

The Technical Context left no item marked NEEDS CLARIFICATION. The open questions were design
choices inside the project's fixed stack: plain browser JavaScript, no build step, no
dependencies. Each is recorded below with the decision, why, and what was rejected.

The author's games in `Games/` are local and private. This feature does not read, track or
modify them, and neither do its tests (R9, R11). Scale estimates come from a one-off reading of
those games, taken before this rule was set and not repeated: about 126 documents, 60 flag
effects, 144 flag checks and 37 moves, 11 of them drawn from a bag. They are used only to size
performance budgets.

---

## R1. Where references are found: one walker shared by the checker and the editor

**Decision**: Add `engine/walk.js`. It exposes `Engine.walk(doc, visitor)`, which visits every
value of a document's header and prose and reports each one with its role:

- **condition**: a condition, as a parsed expression tree
- **effect**: one effect, with its verb, value and nesting path
- **reference**: a document name, with the kind of link
- **command**: a `/command(...)`
- **prose code**: the code inside `{{ }}` in the prose
- **prose link**: a `[[link]]` in the prose

The roles of header keys come from a new `engine/schema.js`. `engine/check.js` is rewritten on
top of the walker and must report exactly the same problems as before. The editor's reference
index (R2) is a second visitor of the same walker.

**Rationale**: Principle III (one concept, one implementation). Today `check.js` holds the only
list of which keys are conditions, effects or names. A second, editor-side copy of those lists
would drift the first time a key is added. Conditions are read with the engine's own
`Engine.parseExpression`, so flags and stats are found exactly as the engine will evaluate them.
That includes `not flag(x)`, nested parentheses and the name-taking functions.

**Alternatives considered**:
- *Regex scan of the raw text in the editor.* Rejected: it misreads quoted text, `{{ }}` and
  nesting, and it duplicates the engine.
- *Building a run (`Engine.Run.create`) and reading its state.* Rejected: a run resolves random
  draws and shows only one outcome. The editor needs every possibility.
- *Walker inside `editor/`.* Rejected: the checker needs it too. Putting it in `engine/` keeps it
  free of the page (Principle I).

## R2. Reference index: rebuilt in full on each change

**Decision**: `editor/refs.js` builds an index from the open documents. It runs on the existing
300 ms debounce (`Editor.changed`), in the same pass that refreshes the problems list. The index
holds:

- every entity, by kind and normalised name
- every use, with its kind and its location (document path plus path inside the header)
- the static map graph (R5)

**Rationale**: walking about 130 documents takes a few milliseconds, and 200+ documents stays well under
the half-second budget of SC-005. A full rebuild cannot go stale. An incremental index would add
invalidation logic for no measurable gain (Principle I: no speculative complexity).

**Alternatives considered**: per-document incremental updates, rejected as premature; a
web worker, rejected as needless at this scale and an extra file boundary.

## R3. Normalising names

**Decision**: Every entity key goes through `Engine.norm`, so `Leg-2a` and `leg2a` are one entry.
The display name is the spelling used most often, with ties going to the first seen. Documents
are matched with `Library.find` from the referring document, which is the engine's own rule.
Same-name documents in different folders appear as separate entries with their folder. The name
written on confirm is the shortest unique name, from the existing `Editor.names()` logic.

**Rationale**: the seekers must agree with the engine (FR-016, FR-019).

## R4. Plain-words descriptions

**Decision**: `editor/words.js` turns an expression tree from `Engine.parseExpression`, or an
effect, into a short English phrase. Examples:

- `nerve >= 2 and not flag(lamp-lit)` → "Nerve is at least 2 and *lamp-lit* is not remembered"
- `stats: { food: -1d4 }` → "Take away 1d4 from Food"

Stat and document names are shown by their display name. Any node it cannot phrase falls back to
the expression as written, and nothing is ever hidden.

**Rationale**: FR-012 and FR-013, Principle II. Using the parsed tree, not string patterns, keeps
the phrase faithful to what the engine evaluates.

**Alternatives considered**: phrasing templates per verb only, with no conditions. Rejected,
because conditions are where authors lose track.

## R5. Map graph: static links with no layout library

**Decision**: The graph is derived from the files, not from a run:

| Link kind | Comes from |
|---|---|
| Both ways | `adjacent` |
| One way | `exits` |
| Entrance | `entrance` |
| Goes to | `go:` in any effect list, labelled with the action or reaction it is in |
| Joined during play | `connect:` effects, both ways, marked as conditional |

A value drawn from a bag becomes one **bag node**, which can be expanded into possible links to
its members. A tag filter narrows the members.

Reachability is a breadth-first search from the start document over every link, counting bag
members as reachable. Hidden or access conditions do not cut links; they are shown on the link.

**Layout**: centred on the current node. Neighbours sit on a ring, incoming on the left half and
outgoing on the right; both-way neighbours are placed by order. Beyond 12 neighbours, the rest
are grouped into a "+N more" node. Nodes are real HTML buttons placed over an SVG layer that only
draws lines and arrowheads. A text list of the same links sits beside the map.

**Rationale**:
- No dependencies are allowed.
- A centred, ring layout matches the spec's walk-from-place model (FR-028) and never needs a
  global layout of the whole game.
- HTML buttons give keyboard focus and accessible names for free (Principle II).
- The text list serves screen readers and dense cases.

**Alternatives considered**:
- *Force-directed whole-game layout.* Rejected: unstable between redraws, hard to read past
  about 40 nodes, and against the walk model.
- *Canvas.* Rejected: no native focus or accessibility.
- *An external graph library.* Forbidden by the constitution.

## R6. View architecture

**Decision**:

- **A registry of views.** Each view is one file in `editor/views/` and registers itself:
  `{ id, label, applies(doc, ctx), render(doc, ctx) }` (contract:
  [contracts/views.md](contracts/views.md)). `editor/app.js` draws a tab bar of the views that
  apply and remembers the last view per document type in memory for the session (FR-004).
- **One shared document.** All views edit the same `doc` object in place and call
  `Editor.changed()`, the model the editor already uses. The Text view replaces the document
  object when its text is readable again.
- **Splitting `forms.js`.** The current file is split along the same seams:
  - shared controls go to `editor/controls.js`;
  - the effects and actions editors go to `views/actions.js`;
  - the fields go to `views/header.js`;
  - the list editor goes to `views/list.js`.

**Rationale**:
- One file per view mirrors how `elements/` works (Principle I: one-step extension).
- Mutating one shared object satisfies FR-002 with no synchronisation code.
- Splitting along existing seams moves code rather than rewriting it, which lowers risk.

**Alternatives considered**:
- *A reactive store with subscriptions.* Rejected: new machinery for a problem the shared object
  already solves.
- *Keeping `forms.js` whole and adding views beside it.* Rejected: it is already 354 lines and
  would grow past what one person can hold (Principle III).

## R7. Attribute schema: engine roles, editor presentation

**Decision**: `engine/schema.js` holds what the engine means by each key, for each type:

- its **role**: condition, effects, names, number, choice, text or raw;
- its **default**: what the engine uses when the key is absent.

The editor adds presentation only, in `editor/schema.js`: labels, hints, and whether a key is
fixed or optional for the type.

Defaults, read from the current engine:

| Key | Default when absent |
|---|---|
| stat `start` | 0 |
| stat `min` | 0 |
| stat `max` | none |
| stat `display` | `bar` if it has a max, else `number` |
| item `kind` | `tool` |
| game `results` | `popup` |

**Rationale**:
- The walker (R1) and the checker need the roles.
- FR-006 needs the defaults.
- Labels and the fixed/optional split are interface decisions and stay out of the engine.

**Scope limit**: `run.js` keeps its own reads of keys. Moving it onto the schema is not needed
for this feature and would risk regressions in play. Tests pin the schema defaults to the run's
actual behaviour (R9).

## R8. Seekers

**Decision**: one dialog, `editor/seekers.js`, called as `Editor.seek(kind, options)`. It
returns a promise of the choice, or `null` if cancelled. Contract:
[contracts/seekers.md](contracts/seekers.md).

- **Layout**: a filter box and a list on the left (`role="listbox"`, arrow keys move the
  highlight). Highlighting fills a detail pane on the right: description, facts, and uses
  grouped by kind. Enter or "Use this" confirms.
- **Following a use**: closes the dialog without a choice and navigates
  (`Editor.reveal(location)`).
- **Toolbar mode**: the same dialog opens from a toolbar menu without a confirm button
  (FR-023).
- **Flag-seeker**: offers "Use new flag *x*" when the filter matches nothing.
- **Stat-seeker**: adds an "add / set" toggle and an amount box, whose value is checked with
  `Engine.parseExpression` before it can be confirmed.

**Writing a stat choice back**: the `stats` and `set` effects are maps.

- Choosing **add** writes `{ name: amount }` into a `stats` step.
- Choosing **set** writes into a `set` step.
- If the edited step has only that one entry, its verb is switched in place.
- Otherwise the entry moves to an adjacent step of the other verb, created if needed.

**Rationale**: one component for all kinds (Principle III). A native `<dialog>` gives focus
trapping and Escape with no code.

## R9. Tests: a browser runner with no install

**Decision**:

- `tests/index.html` runs every suite when opened through `start.bat` at `/tests/`. It uses a
  runner of under 60 lines in `tests/runner.js`: `test`, `assert`, `equal`, grouped results, and
  a summary line.
- **Fixtures** come only from versioned folders inside the repository:
  - `game-example/`, a game written for this purpose (R11);
  - `tests/broken/`, small documents with deliberate mistakes.

  They are read through the local server's directory listing. Tests never read `Games/`.
- `tests/headless.ps1` runs the same page in headless Edge and prints the summary, for a
  one-command check. It is optional and only uses the browser already installed.
- `.gitignore` is unchanged. `Games/` stays ignored and untouched.

| Suite | Covers |
|---|---|
| `engine.test.js` | Parser, expressions, schema defaults matching the run |
| `check.test.js` | Rewritten checker reports the same problems as the old one |
| `games.test.js` | `game-example` loads with zero problems; seeded random runs with no failure or dead end |
| `roundtrip.test.js` | Byte-identical save; rewritten headers keep their meaning |
| `refs.test.js` | Index counts on `game-example` equal `tests/game-example.expect.json`; unpaired flags (from `tests/broken/`); reachability |
| `words.test.js` | Plain-words phrases |
| `views.test.js` | Each view mounted into a detached element: which views apply, groups, tabs |

For `check.test.js`, the problems from the current `check.js` on `game-example` and
`tests/broken/` are captured once as a baseline.

**Rationale**: Principle IV. A headless Edge harness run earlier in this session proved the
approach. A fixture written for testing can cover every engine feature on purpose, which the
author's own games do not guarantee, and it keeps those games private.

**Alternatives considered**: Node with jsdom, rejected because Node is not installed and it
breaks the no-install rule; Playwright, rejected as a dependency.

## R10. Comment-loss warning

**Decision**: when a value changes in a document whose original header contains a `#` comment,
the editor warns once per document, before the first rewrite is kept. `game-example` includes
one commented header to test this.

**Rationale**: Principle V and the edge case in the spec. Keeping comments through a rewrite
would need a different parser with a source map, which is out of scope.

## R11. The example game (`game-example/`)

**Decision**: write a small new game, *The Lamplighter's Errand*, in `game-example/` at the
repository root, under version control. It is the fixture for tests, the walkthrough in
[quickstart.md](quickstart.md), and a copyable example for GUIDE.md. Nothing is copied from
`Games/`.

It is written so that every engine feature the views, seekers and map handle appears at least
once, and so that it loads with zero problems and no unpaired flags:

| Folder | Documents | Exercises |
|---|---|---|
| (root) | `game.md` | `start`, `on-turn` (food −1 every second turn, through `if: turn() % 2 = 0`), `labels`, `theme` |
| `scenes/` | `arrival` | `choices: /all(origins)`, `as: origin`, `on-choose: go: places/village` |
| `origins/` | `smith`, `scribe` | choice docs; `on-choose` gains; custom key `home`; `scribe` has `available: unlocked(lamplighter)` |
| `stats/` | `food`, `coin`, `nerve` | `step: 1`. Food: max 10, `on-empty: end`. Coin: no max, so it shows as a number. Nerve: `display: hidden`. Each has prose (the stat-seeker's "info") |
| `places/` | `village`, `market`, `road`, `gate` | `adjacent` (village ↔ market, village ↔ road); `exits` (road → gate); `access: has(pass)` with `blocked`; `hidden: not knows(the-gate)`. Market action "Go home" with a dynamic `go: "{{origin.home}}"` |
| `woods/` | `index` (section: `entrance: ./clearing`), `clearing`, `hollow` | section entrance; gate ↔ woods; clearing ↔ hollow; `connect: [places/village, woods/hollow]`; `unlock: lamplighter`; `end:` |
| `events/` | `storm` (tags: weather), `fox`, `peddler` (tags: trade) | scenes reached from road by the repeatable "Travel on" (`go: /drawfrom(events)`) and the one-time "Watch the sky" (`go: /drawuniquefrom(events, tag=weather)`), so a bag never runs out during random test runs; `return: true` |
| `items/` | `bread` (consumable), `pass`, `lantern` | `on-use`, `use-if`, `passive: { nerve: 1 }`, `gain` and `lose` |
| `lore/` | `the-gate`, `old-song` | `learn`, `knows()`, a `[[the-gate]]` prose link |
| `lists/` | `greetings` | list document drawn by `let: { greeting: /drawfrom(greetings) }` |

**Flags with fixed, known uses**, for tests and the walkthrough:

| Flag | Set | Cleared | Checked |
|---|---|---|---|
| `lamp-lit` | 1: `items/lantern` on-use | 1: `woods/hollow` on-enter | 2: `woods/clearing` action `if`, and `woods/hollow` prose |
| `met-peddler` | 1: `events/peddler` | 0 | 1: `places/market` action `if` |

**Format coverage**:
- one header with a `# comment` (R10);
- one file with CRLF line endings;
- one long `|` text value;
- one nested `if`/`then`/`else` two levels deep.

That is 23 documents. The expected counts of entities and uses are recorded in
`tests/game-example.expect.json` when the game is written. Any later change to the game updates
that file in the same change.

**Rationale**: the user's own games stay local and private. A purpose-built fixture covers every
case on purpose and stays small enough to reason about by hand.

**Alternatives considered**:
- *Tracking the author's games.* Rejected by the user.
- *Copying one of them.* Rejected: they stay unseen.
- *Only inline fixtures in tests.* Rejected: the map, walkthrough and round-trip need a whole,
  playable game.
