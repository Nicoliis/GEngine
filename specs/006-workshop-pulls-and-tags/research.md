# Research: Pulls, Tags and Kept Values in Workshop Mode

Phase 0 of [plan.md](plan.md). Decisions follow the clarifications of [spec.md](spec.md) (2026-12-28).

## What is there today

- **Engine**: draws are `/drawfrom(bag[, tag=x][, n])`, `/drawuniquefrom(...)`, `/all(...)`
  (`engine/commands.js`, `engine/run.js` `bagRequest`, `bag`, `candidates`, `draw`). A bag is a folder or a file,
  and its first argument is required (`library.bag(name)`). Tags are read from `tags:` (`engine/library.js`,
  normalised with `norm`). `{{word}}` is looked up in the current document, kept values, stats, `game.md`, then
  documents; names in effects pass through `render` before `find` (`run.find`), so `go: "{{next}}"` works.
  The checker reports an unknown bag (`engine/check.js:28`).
- **Editor models**: a word that is not a stat is a `remembered` value in conditions and calculations
  (`editor/condition.js`, `editor/calculation.js`), and `foe.strength` is one as well. Result-line amounts may be
  any readable expression (`editor/lines.js`).
- **Workshop**: a pin reads and writes its own keys (`editor/workshop/pins.js`); whatever no pin claims becomes
  a sealed Advanced pin. A comparison side is shown only when made of stats, numbers and dice (`TERM_KINDS`),
  so `coin >= price` and `0 - price` are Advanced today. Draws show on the board as strings to a pile
  (`editor/workshop/layout.js`, from the index of references `editor/refs.js` `bagNode`). Quests are data with a
  `done(facts)` check (`editor/workshop/quests.js`), tools are listed in `editor/workshop/tools.js`, facts are
  worked out in `editor/workshop/facts.js`.

## R1. The engine reads a pull from tagged elements across the whole game

- **Decision**: A draw whose first argument is a tag (`/drawfrom(tag=foe)`, `/drawuniquefrom(tag=foe, tag=night, 2)`,
  `/all(tag=foe)`) draws from every document of the game carrying all those tags, except `game.md` and folder
  index documents. `bagRequest` sees that the first argument is a `tag=` and gives an empty name;
  `library.everything()` gives that bag (key `#tags`, so "never twice" remembers it per tag set as
  `#tags:foe,night`). `candidates` filters by tags and availability as for any bag. The checker accepts it, and
  reports "Nothing in the game is tagged foe" when no document carries the tags (a warning, as for an empty
  folder). The index of references (`refs.js`) gives it a pile node "Everything tagged foe".
- **Rationale**: the smallest change that reuses every existing rule (tags, availability, unique draws, "ran
  out"). A draw narrowed to a folder (`/drawfrom(enemies, tag=foe)`) is unchanged.
- **Alternatives considered**: a new command (`/drawtagged(foe)`) duplicates the draw code; a magic folder name
  (`*`) is invisible in plain words and could clash with a real folder.

## R2. How a Pull from… pin reads and writes

- **Decision**: A pull is a header value under the store-into name: `foe: /drawuniquefrom(tag=foe)`. The pin
  claims any key of the card that is **not** a key the engine knows for that kind (schema keys and `name`, `type`,
  `step`, `tags`, `available`) and whose value is exactly one draw command whose arguments the pin can express:
  a source that is a plain name of a folder or file, or none; `tag=` arguments with plain words; at most one
  whole number. Anything else (commands inside, `{{…}}`, other commands) stays an Advanced pin, unchanged.
  How many maps to commands: *one* → `drawfrom`; *one, never twice* → `drawuniquefrom`; *N* → `drawfrom(…, N)`;
  *N, never twice* → `drawuniquefrom(…, N)`; *all* → `all`. Writing goes through `Engine.parseCommand` for
  reading and one small writer (`Editor.workshop.pulls.write`) for the text.
- **Rationale**: the engine already reads commands in header values (`game.md` values are built at step 0); the
  store-into name is the key itself, so renaming is moving the key (order of other keys kept).
- **Alternatives considered**: a `let` step (keeping while playing) is out of scope (clarification 1).

## R3. Tags pin

- **Decision**: One Tags pin (single) on every kind but the game. It claims `tags`. Chips with ✕, and "+ tag"
  opens the picker with kind `tag`: the game's tags (normalised as the engine does, shown with the spelling most
  used) with how many elements carry each, and a new one. Writing keeps the form the file used: a list stays a
  list, a comma text stays a comma text; the last tag removed removes the key. A `tags` value written as a
  command or with `{{…}}` stays Advanced.

## R4. Values pin and a card's own values

- **Decision**: One Values pin (single) claims every key that is not a schema key, not a pull (R2), and whose
  value is a plain number or a plain word (no command or templated name). Rows read *name is value*; "+ value" asks a
  name (the picker offers the value names used by cards of the same kind first) and a number or a word. Names
  refused: schema keys of the kind, `name`, `type`, `step`, `tags`, `available`, and any key a pull or another
  pin claims.
- In checks, sums and amounts of the same card, the card's number values are offered as "its *price*" and
  written as the bare name (`price`), which the engine reads from the card first. Workshop's comparison sides
  gain a fourth term kind, **value** (`{ t: "remembered", name }` in the existing models), so `coin >= price` and
  `foe.strength + 1` are no longer Advanced. Result amounts (add, take away, set) accept a value as well as a
  number.

## R5. Stored names in pickers and text

- **Decision**: `Editor.workshop.stored(docs, library)` lists every pull: its name, the card that stores it, how
  it is written from elsewhere (`foe` on the game card, `market.special` from another card, the bare name on its
  own card), what it holds (`one` element, `several`, or a `word` from a list), the kinds of the elements it can
  draw, and the number values every one of them carries (R4). Pickers use it:
  - a blank asking for a place, item, lore entry or scene offers stored names that hold *one* element and whose
    candidates are all of that kind, marked "pulled", and writes `{{foe}}` (or `{{market.special}}`);
  - a comparison side, sum or amount offers number values: the card's own ("its price"), and the pulled values
    ("foe's strength", written `foe.strength`);
  - the card's text gets **+ Insert**, a menu of stored names and pulled values that inserts `{{…}}` at the
    cursor.
- **Rationale**: one list, worked out from the files after every check (Principle V), drives every picker.

## R6. Unknown references

- **Decision**: A blank whose value is `{{name}}` or a value name that no stored name or own value gives is shown
  with "not found" on the card, and Workshop's health counts it in its "no problems" check, from a Workshop-only
  fact, without changing the engine's checker (which already reports a missing document when a run is built).

## R7. Tools, quests and facts

- **Decision**: Two tools, `tags-pulls` ("Tags and pulling": Tags pin, Pull from… pin, pulled names in pickers
  and + Insert) and `values` ("Values": Values pin, a card's own values in its checks and amounts). Two teaching
  quests:
  - **t-pulls**, "Let chance decide who you meet": two or more elements share a tag, a pull draws from that tag
    into a name, and a text or a name blank uses it. Unlocks `tags-pulls`. Try it plays from the card using it.
  - **t-values**, "Give something a price": a card has a value and one of its own checks or results reads it.
    Unlocks `values`.

  `facts.js` gains `tags` (tag → elements), `pulls` (stored names with their sources) and `uses` (where stored
  names and own values are read).

## R8. Elements (Principle VI)

- **Decision**: New elements in `editor/elements/workshop/`: `tags-blank` (chips and + tag), `source-blank`
  (folder, list or tags, with the count it can pull from), `values-blank` (rows of name and value), `value-blank`
  (a number or a value, used by amounts and comparison sides) and `insert-menu` (the text's + Insert). The picker
  gains the kinds `tag`, `source`, `value` and `value-name` (names of values used by cards of the same kind), and
  the pulled names section.
