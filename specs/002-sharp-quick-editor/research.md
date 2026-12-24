# Research: Sharp & Quick Editor

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-24

The Technical Context has no NEEDS CLARIFICATION: the stack is fixed by the constitution (plain browser JavaScript, no build step, no dependencies) and the ten clarifications settled the behaviour. What remained were design choices inside that stack, recorded below.

Everything builds on feature 001: `Engine.walk`, `Engine.schema`, `Editor.refs`, `Editor.words`, `Editor.seek`, the views registry, and the document model (`Editor.readDocument` / `Editor.writeDocument`).

---

## R1. Flows are data; one runner shows them

**Decision**: each quick flow is a declarative definition in `editor/flows/<type>.js`, registered with `Editor.flows.register(type, steps)`. One runner, `editor/flow.js`, shows any flow, one step per screen. A step is:

```text
{ id, ask, kind, optional?, when?(doc, ctx), options?(doc, ctx), read(doc), write(doc, answer, ctx), part?(doc) }
```

- `kind` picks the step's control: `choose`, `name`, `prose`, `number-pair`, `lines`, `pick-many`, `folder-or-pick`.
- `read` gets the current answer out of a document; `write` puts an answer into one. Both act on the same document object as the 001 views.
- `part` gives the summary piece this step owns, so the card and the flow share one source.

**Rationale**:
- Eight document types plus actions with one runner keeps the code small (Principle I: one-step extension, like `elements/` and `views/`).
- Because `read`/`write` are pure functions of the document, the same step serves creating, editing from a card (FR-013) and tests without the page.

**Alternatives considered**:
- *Hand-written screens per type.* Rejected: about eight times the code, and the steps would drift apart.
- *Reusing the 001 Header form with fields hidden.* Rejected: it cannot give one question per screen.

## R2. A flow builds a document in memory and saves it only when Done

**Decision**: a new flow starts from `Editor.readDocument("")` plus `type`. Each `write` changes that in-memory document. On Done, the document joins `state.docs` like any other new file, through the existing create path, and becomes one change in the history (R7).

Editing from a card runs the same step on the existing document object. A step's `write` only changes the keys it owns, and only when its answer differs from what `read` returns. So the 001 rule "rewrite the header only when a value changes" (FR-021) holds without new code.

**File placement** (the spec has no folder step): the default folder for a type is the folder that already holds most documents of that type in this game, else `items/`, `places/`, `scenes/`, `stats/`, `lore/`, `pages/` or `lists/`. The name step shows the resulting path in small print, with "change folder" as a secondary option. The slug comes from the name, as in 001's New dialog, which this flow replaces.

## R3. Summary sentence and card, from the same parts

**Decision**: `editor/summary.js` builds the summary of a document as a list of parts. Each part is `{ text, step, trail }`, gathered from the flow's steps (`part(doc)`), with effect and condition text from `Editor.words`. The card view (`editor/views/card.js`) shows the parts as tappable chips, and the step screen shows the same parts as its top line.

Keys no step owns, effects that are not expressible as lines (R4), and prose links are found with `Engine.walk`. They appear as "Also:" lines, each opening the 001 view that edits it, through `Editor.refs.viewOf(trail)` and `Editor.reveal` (FR-014).

**Rationale**: one source for the flow's summary and the card means they never disagree. Reusing the walker keeps "what can't be expressed" honest.

## R4. Part lines: a fixed, lossless mapping

**Decision**: `editor/lines.js` converts between effects and conditions and *lines* `{ word, ...parts }`:

| Line | Effect or condition in the file |
|---|---|
| `add` stat n (n > 0) / `take away` stat n | inside `stats: { stat: ±n }` (a negative number or `-1d4` reads as take away) |
| `set` stat v | `set: { stat: v }` |
| `give` / `take` item n | `gain` / `lose`: `item` when n = 1, otherwise `{ item: n }` |
| `teach` lore · `remember` / `forget` flag · `go` place · `say` text · `end` title, text | `learn`, `flag`, `unflag`, `go`, `say`, `end` |
| `needs` flag / stat `at least` or `at most` v / item [n] / lore / `been` place | `flag(x)`, `stat >= v` or `stat <= v`, `has(x)` or `has(x, n)`, `knows(x)`, `visited(x)`; several lines are joined with ` and ` |

**Reading a condition**: parse it with `Engine.parseExpression`. Only a top-level `and` of these simple nodes becomes lines; anything else (`or`, arithmetic, dice, `not` other than `not flag`) is *not expressible*.

**Reading effects**: only plain effects become lines. `if`/`then`/`else`, `/command(...)` values, `{{ }}` names, `let`, `open`, `close` and `connect` are *not expressible*. They stay in place untouched, shown as locked lines ("Opens in Actions").

**Writing back**: the converter rebuilds only the effect entries that came from lines, in place. It keeps unexpressible entries at their positions, and writes nothing if the rebuilt lines equal the read ones. A test pins the conversion: for every expressible effect and condition in `game-example`, reading and then writing gives a deep-equal value.

**Rationale**: no parsing of free text (clarification 8). A small closed mapping keeps "a line means exactly what its parts say" and byte identity.

## R5. Drafts in localStorage, per game

**Decision**: drafts live in `localStorage` under `editor-drafts:<norm(game title)>`, as a JSON list of `{ id, type, step, meta, body, queue, created }`. They are written on every answer (cheap and synchronous), read when a game opens, and listed in the document list under "Unfinished".

A draft is never in `state.docs`, so it is not in `files()`, saving, the ZIP, the problems list, `Editor.refs` or play test. Discard asks for confirmation (FR-019b note).

**Rationale**: drafts are small; `localStorage` is synchronous and survives reloads. The editor does not load the player's IndexedDB store, and adding it for this would mean an extra file and async plumbing.

**Constitution note**: allowed by constitution v1.2.0, Principle V, "Unfinished elements (drafts)", adopted for this feature. The limits above (per game; never saved, zipped, checked, indexed or played; removed when finished or discarded) are the ones the principle sets.

## R6. Flow queue

**Decision**: the runner holds `queue: [{ type, name, context }]`. Naming something new pushes an entry (deduplicated by type and `norm(name)`) and marks the answer `{ name, created: true }`, written as the slug name, so the reference is real at once.

On Done, the next entry starts with its name step prefilled, and a "Next: set up the stat Sanity · 1 more after this" banner shows. Leaving the runner turns the current flow and every remaining queued entry into drafts (R5). Queued defaults follow the spec's Assumptions, using `context` (for example, a place named from a place's connections is connected back to it).

## R7. Undo: snapshots per change

**Decision**: `editor/history.js` records changes as `{ label, before: Map<path, doc|null>, after: Map<path, doc|null> }`, where each document is a `structuredClone` of the editor's document object. That clone carries `head`, `original`, `crlf` and `gap`, so restoring one gives byte-identical output.

- **Edits**: `app.js` keeps `lastCommitted: Map<path, clone>`. Each `Editor.changed()` schedules a commit 600 ms later, which compares `writeDocument(current)` with `writeDocument(lastCommitted)` and records one change per document that differs. Typing bursts become one entry.
- **Explicit records**: create, rename (one change across two paths), delete and finishing a flow are recorded directly.
- **Undo / Redo**: restore `before` / `after` into `state.docs`, open the affected document, and show "Undone: <label>". A new change after an undo drops the redo branch.
- **Keys**: Ctrl+Z and Ctrl+Y (also Ctrl+Shift+Z) are ignored while focus is in a text box, where the box's own undo applies.
- **Labels**: the label is the document's name plus the first summary part that differs between before and after (R3), for example "Bread, +4 Food".

**Rationale**: snapshots are simple and exact (FR-019b, SC-009). At hundreds of small documents, cloning one document per change costs nothing noticeable.

**Alternatives considered**: operation-based undo (inverse operations per edit). Rejected: every control would need an inverse, and the chance of a byte mismatch would be real.

## R8. Layout: one switch at 1024 px, 44 px everywhere

**Decision**:
- **Below 1024 px** (CSS `@media (max-width: 1023.98px)`): `#work` becomes one column. The header gains "☰ Documents" and "⚠ Problems (n)" buttons, which open the list and the problems as slide-over panels (`<dialog>`, so focus and Escape work).
- **From 1024 px**: the three columns stay, with tighter gaps.
- **Touch targets**: a global `min-height: 44px; min-width: 44px` on buttons, selects and the clickable parts of inputs. Density comes from removing empty space, not from shrinking targets.
- **Step screens**: a flex column with the summary at the top, the question and the body (which scrolls on its own when an option list is long), and a sticky bottom bar with Back, Skip (when optional) and Next or Done (FR-018).
- **Phone keyboard**: `scrollIntoView` on focus keeps the field above the on-screen keyboard; `visualViewport` sets the bottom bar's offset.

**Rationale**: the constitution's limits (360–430 phones, 1024+ desktop) and clarification 9. Dialogs for the panels avoid custom focus traps.

## R9. Card-first opening replaces "last view per type"

**Decision**: a `card` view (order −1) applies to every readable document except lists. `app.js` opens every document on `card`, a list on `list`, and an unreadable one on `text`. The 001 memory of the last view per type is removed (FR-012 supersedes 001's FR-004).

Tapping a card part opens that step screen in the work area. Done or Back from a lone step returns to the card.

## R10. Choices in the detailed views become segmented buttons

**Decision**: in the 001 Header view, choice keys (`kind`, `display`, `results`, `type`) become a row of tappable buttons with `aria-pressed`, with the engine default marked. They replace the select. Absent optional keys already show only as "Add more" pills (001), so no empty rows remain (FR-015).

## R11. Tests

**Decision**: extend `tests/` (Principle IV), with no new tools.

| Suite | Covers |
|---|---|
| `flows.test.js` | Each flow driven by its steps without the page (answer → `write`), then the document checked with `Engine.check` (no new problems) and a seeded run that uses the result as its summary says (SC-005) |
| `lines.test.js` | Effect and condition ↔ line round-trips over every expressible value in `game-example`; unexpressible values stay untouched |
| `summary.test.js` | Card parts for each `game-example` document; "Also:" lines for what flows cannot express |
| `history.test.js` | Undo and redo over create, edit, rename and delete; undo-all leaves the files byte-identical (SC-009) |
| `layout.test.js` | The editor in a frame at 360 × 640 and at 1023 / 1024 px wide: no sideways scroll, every control ≥ 44 × 44, every step screen fits without page scroll, one versus three columns (SC-003, SC-006) |
| Additions to `views.test.js` | Card-first opening, drafts across a reload (via `localStorage`), and the queue order |

The tap counts of SC-001, SC-002 and SC-004 are checked by scripted runs that count clicks in the frame. The timed and hands-on criteria (SC-001's 30 s, SC-008) stay manual, in the quickstart.
