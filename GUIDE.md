# Writing a game for EngineHTML

Run `start.bat` (it needs Python), which serves the engine to your own computer and opens it at `http://127.0.0.1:8000/`. Then choose a ZIP or a folder. Opening `index.html` from disk does not work. `game-example/files/` is a small complete game to copy from, and `game-example/compress.zip` is the same game ready to load: *The Lamplighter's Errand*, an errand to relight a lamp beyond an old gate, written to use every feature in this guide at least once.

## Workshop mode

With `start.bat` running, open `http://127.0.0.1:8000/editor/`. The first time, the editor opens in **Workshop mode**: your game as a corkboard, quests that teach each kind of element by building your own game, and only a few buttons to start with. Everything in it changes the same files as the advanced editor, and **Advanced editor** (or **⋯ › View › Advanced editor**) switches to it at any time, with your unsaved changes and your undo history. **🧷 Workshop** in the advanced editor brings you back. The editor opens in whichever mode you used last.

**The board.** Every document is an index card, with its kind written on it (place, scene, item, stat, lore, list, page, the game card) and the start of its text. Red string joins cards that lead to each other: paths both ways, one-way paths (with an arrow), entrances, the scene's choices, where play starts, actions that go somewhere, and draws from a bag (dashed, to a pile). Cards are laid out from the files every time: the game card at the top, then where play starts, connected places near each other, places nothing reaches yet in their own row, and items, stats, lore and lists in drawers below. Drag to move the board, pinch (or the wheel, or **+** and **−**) to zoom, **Fit** to see it all; on a keyboard, the arrow keys move it and **0** fits. **☰ Stack** shows the same cards as a pile, with their strings as buttons ("Leads to Market"); **▦ Board** goes back. The **View** section of **⋯** offers the same three ways to look at the game, *Workshop board*, *Workshop stack* and *Advanced editor*, with the one in use marked. A card with problems shows ⚠ and the count: tap it to go to the cause.

**Writing on a card.** Tap a card to turn it over; it opens at its top. Write its name on the top line and its text below. On the game card the top line is the title: when the opening text starts with the title as a heading (`# The Last Lamp`), the heading changes with it. Its mechanics are **pins**, short sentences with blanks to tap: *Leads to* [Market], *Player can* [Buy bread] *only if* [Coin is at least 1]: [Take away 1 from Coin] [Give Bread], *Locked until* [carries Pass], *saying* [The warden wants a pass.], *Used up when used*, *When it runs out:* [End the story]. **+ Pin** lists the pins that fit this card, each with one line on what it does. A blank that names something offers the game's own names, with where each is used (tap *Used in…* to see), and **New…** to make one on the spot, named. **+ New card** asks only what kind of card and its name. **How this works** on every card explains its kind with an example. Whatever a card holds that pins cannot show (a branch, a draw, a name decided during play, a condition with *or*) is kept exactly as written and shown as an **Advanced** pin: tap it to open the advanced editor at that spot. Every change is one step for **↶ Undo**.

**Quests.** The sticky note shows a quest. The first chapter builds your own game in eight: name your game and write its first page, somewhere to stand, a road out, something to carry, something to watch, a choice that matters, a locked door, and the end. **Start** shows the steps one at a time, outlines what to tap, and offers sample text to keep or replace (**Use**). The note moves only when you press something, never because your files changed: **Next step →** and **← Back** move between steps (**All steps** lists them, and tapping one goes to it), and the last step has **Done ✔**. Done ✔ looks at your game then: if it does what the quest asks, the quest is completed (it counts for your rank and unlocks its tools), stamped, and **▶ Try it** starts a play test right at what you built; if not, the note says *Not yet* and stays. **Next quest →** goes to the next quest of the chapter, in order; **Skip, I know this** moves past one and unlocks its tools; the skip lasts while this game is open, so the quest is offered again when you open the game (or another one) later. While you follow a quest, it has its own part of the screen above everything else, so cards and choices open below it and the instruction never goes out of view; each part scrolls on its own. Closing a card brings the board back to it. When a game opens, the note starts at the first quest the game does not do yet. After the chapter, the note suggests what your game could use next (a place nothing reaches, a stat nothing changes, a tool you have not learned yet), as it was when the list was made: **Go there** opens the card, **Done ✔** checks it, **Not now** hides it, **Look again** makes the list afresh. **📜 Quests**, beside **🏅 Badges** (in **⋯** on a phone), is the quest log: every quest of the chapter and every teaching quest with how many are done and your rank, each marked done, *your game does this* (press Done ✔ to complete it), skipped, or not yet, with **Start** (or **Open it**) to follow it on the note and **▶ Try it** for those done.

**Tools.** You start with places, pages, paths, writing and play test. Each quest unlocks what it teaches (items, things to do and giving at quest 4, stats at 5, scenes at 6, conditions at 7, endings at 8), and while a quest is in progress its tools are lent to you. Lore, secret places, flags, *Only if… otherwise*, and sums and dice rolls each have a quest of their own. In a list of results, **± An item** gives or takes it (switch *Give*/*Take*), **± A stat** adds to it, takes from it or sets it (*+* / *−* / *=*, keeping the number), and **± A flag** remembers or forgets. Checks are joined by one word, shown between them: tap it to choose *and*, *or*, *xor* (exactly one), *nand* (not both) or *nor* (neither); mixing words in one condition is done in the advanced editor. An **Only if… otherwise** result holds a check, then the results for when it is true (*then:*) and when it is not (*otherwise:*). Every result has a **☰** beside its ✕: drag it to move it (into a branch, out of it, up or down), or tap it for the same moves as a menu, so nothing has to be written again. With **sums and dice rolls**, each side of a comparison can be more than one stat or number: tap **±** to add a stat or a number, tap a **+**/**−** to swap it, and **±** again to change or remove a part. Dice rolls are offered only inside an *Only if… otherwise* result, which is checked once, when the player does the action: [Nerve + 5] *is less than* [roll 1 d 12 − 1], *then* …, *otherwise* …. An action's own *only if*, a lock or a hidden place is read again every time the screen is drawn, so the engine refuses dice there. A branch inside a branch is left to the advanced editor. **More tools…**, at the end of every list of choices while anything is still locked, shows what is: **Show me** starts the quest that teaches it, **I know this** unlocks it now. A pin made with a tool you have not unlocked yet says *New to you*. Nothing is ever hidden from a game that already uses it, and the advanced editor is never locked. Lists, draws from bags, remembered values, unlocks across runs, every-turn steps, sections, theme and labels are made in the advanced editor.

**Tags, pulls, tables and values.** Three teaching quests add them: *Let chance decide who you meet* unlocks **Tags and pulling**, *Make some things rarer than others* unlocks **Tables**, *Give something a price* unlocks **Values**.

- **Tags** (**+ Pin › Tags**): words on a card (`tags: foe, night`). **+ tag** offers the tags the game already uses, with how many cards carry each, or a new one; ✕ removes one.
- **Pull from…** (**+ Pin › Pull from…**, on any card): *Pull* [one, never twice] *of* [elements tagged foe · everything in a folder · a line from a list · a table] *, store into* [a name]. It is written as one value under that name (`foe: /drawuniquefrom(tag=foe)`) and says how many it can pull from now. Only the chosen way shows, like the word joining checks: tap it to choose another (*one*, *one, never twice*, *some*, *some, never twice*, *all*). Stored on the game card, the name is read everywhere (`{{foe}}`); stored on another card, it belongs to that card (its own text reads `{{special}}`, others read `{{market.special}}`).
- **Tables** (**+ New card › Table**): a card that gives some things more often than others. Its **Rows** pin lists what can come out, each with a weight typed in its box and its chance beside it (*about 60%*): **+ element** (one card), **+ tag** (every card carrying it, sharing the row's weight: *3 share it · about 10% each*), **+ table** (another table, which gives its own rows by their chances) and **+ nothing** (a chance that nothing comes out, once per table). A weight is a whole number, 0 or more; 0 keeps a row without letting it come out. Pull from it (*Pull … of* [a table], and the pin says *the weights apply*), or add the result **Give one from a table…**, which draws again each time it happens (`gain: /drawfrom(chest)`); it notes rows that are not items, since only items can be given.
- **Values** (**+ Pin › Values**): numbers and words a card carries (`price: 4`). Its own checks and results read them: in a comparison or an amount, **±** or **𝑥** › *its price*. When a card is pulled, what it carries is read through the name: *foe's strength* (`foe.strength`), offered when every card the pull can draw has that value.
- **Using what was pulled**: a blank asking for a place, an item, a lore entry or a scene also offers what a pull stores, marked *(pulled)*; **+ Insert** under a card's text puts a pulled name or a value into it. A name no pull gives any more says *(not found)*, and the game health counts it.

**Game health and badges.** The meter on the note is the share of these checks that pass: play has a starting point, every place can be reached, no dead ends, an ending the player can reach, every stat changes, every item can be found, every lore entry can be learned, and no problems. A check that does not apply yet (no lore, say) does not count. Tap the meter for the list; **Show me** on a check goes to the card it is about. Milestones (a first path, a locked door, a secret place, three endings, a roll of the dice…) are the game's **🏅 Badges**: a game has a badge while its files meet it, whoever opens it, and loses it if they stop. One the game gains while you edit it gets a quiet stamp; the drawer lists them all, earned or not. Under **Milestones** the drawer also counts what the game has, in steps: reachable places, actions, pieces of lore and paths (10, 25, 50, 100, then every hundred up to 1,000), branching decisions, items and scenes (10 to 500), stats and endings (5 to 100), secret and locked places (5 to 50) and words written (1,000 to a million). Each row shows this game's count and the next step. When several steps are earned at once, only the highest gets a stamp.

**Your profile** (**⋯ › Your profile**) shows your rank (*Apprentice*, *Journeyman*, *Storyteller*, *Loremaster*, from the quests you have done), your tools, **Unlock everything** and **Start over**. It is kept in this browser, for all your games, and holds no part of any game: clearing the browser's data only resets your rank and tools (badges belong to each game, not to you).

## The advanced editor

With `start.bat` running, open `http://127.0.0.1:8000/editor/` and switch to **Advanced editor** to write a game with quick, tappable steps instead of editing headers by hand. It works on the same files, on a phone as well as on a computer.

- **Open a folder** in Chrome or Edge and **Save** (Ctrl+S) writes back into it. Other browsers, phones, and games opened from a ZIP save a ZIP instead, named after the game's title (*The Last Lamp* saves `the-last-lamp.zip`; a game without a title saves `game.zip`).
- **↶ Undo** and **↷ Redo** (Ctrl+Z, Ctrl+Y) go back and forward through every change since the game was opened, and say what each one changed.
- Renaming a document does not change the documents that mention it. The problems list shows them.
- **Play test** keeps its own saves.

**Making something new.** **＋** (or **+ New**) asks one thing per screen: what it is, its name, what it says, then what that kind of thing needs. For an item: tool or consumable, what happens when it is used, and optionally when it can be used and what it changes while carried. Nothing moves on by itself: choose, then **Next**. **Back** keeps your answers, **Skip** leaves an optional step empty, and **Done** appears as soon as only optional steps are left. Places, scenes, stats, lore, pages, lists and actions each have their own short run of questions, and **New game** starts with the game's own (title, where play starts, what happens every turn).

**Conditions, calculations and steps open in their own pop-up.** Wherever one is written (*only if*, *usable if*, *access*, *hidden*, *what happens when it is used*…) the field shows it in plain words, such as *Coin is at least 2 and you carry Pass*. Tap it to build it:

- **Conditions** are built one check at a time. **+ Add a condition** lists every kind of check, grouped and explained: compare two numbers, a flag, carrying an item, knowing lore, having visited or being at a place, an unlock from an earlier run, a document drawn into this run, a remembered value. Choose the kind, and only its parts are shown. A name opens the seeker, and a number is typed in place.
- **Connections.** Between two checks, the connection is a button: **and**, **or**, **xor** (exactly one), **nand** (not both) or **nor** (neither). Changing one regroups the checks the way the engine reads them, and the group shows as a frame.
- **Groups.** **Group with the next one** frames two checks, and each group says how its checks combine: **all**, **any**, **none** or **not all** of these. **Ungroup** takes the frame away.
- **Calculations** are values joined by plus, minus, times, divided by or a remainder, with brackets as frames.
- **Variables.** The 𝑥 next to a number chooses a variable instead: a stat, how many of an item, the turn number, the number of runs, a remembered value, or a whole calculation. **+ New remembered value…** asks for its name, what is kept and where it is first kept, and writes that `let` in the same change.
- **Steps** are lines. Each line starts with a word chosen from a list, then only the parts that word needs: `add` · Food · 5, `take away` · Nerve · 2, `give` · Bread · 1. Tap a stat or an item to start a line for it; typing a negative amount on an `add` line turns it into `take away`. **+ Add a branch** makes an *only if* line with its own condition and its own *then* and *otherwise* steps. A step lines cannot say, such as a draw from a bag, is shown as written and edited as written.
- **Edit as text** shows the condition, calculation or steps exactly as they are written in the file, and goes back whenever the text reads. A condition the screen cannot show (a function such as `min( )`) stays text, with the reason, and is never rewritten.

Pop-ups open on top of each other (*Steps › Only if › Calculation*). **Done** hands what you built back to the pop-up below; only the last **Done** changes the document, as one change to undo. **Cancel** (or Escape) drops that pop-up and keeps the one below as it was. Opening another document while a pop-up has changes asks first. Something not changed is never rewritten.

**Naming something that does not exist yet** (a stat called Sanity, a new place) offers to create it, in the lines and in the seekers. It is used straight away, marked *(new)*, and its own questions come right after the ones you are answering; outside a run of questions it waits as an unfinished element. Lists of names show the ones used most recently first.

**Unfinished** elements are kept in this browser, even if the page reloads, and listed at the top of the documents. Tap one to carry on where you left it, or ✕ to discard it. They are not part of the game until finished: they are never saved, zipped, checked or played.

**Every document opens on its summary**, a sentence in plain words such as *Bread — consumable. When used: +3 Food.* Tap any part to change just that, and you are back on the summary. Optional things not used yet are offered with **+**. Whatever the summary cannot show is listed under **Also** and opens the detailed view at that spot.

**The detailed tabs** are still one tap away:

| Tab | Shows |
|---|---|
| **Summary** | The sentence above, each part tappable |
| **Header** | The name, what it is, the prose, then its attributes: what this kind of document is made of (always shown, with the value the engine uses when you leave it empty), what it may also have (under **Add more**), your own fields, and fields kept from a kind it was before |
| **Actions** | What the player can do here and every list of steps, one sentence per step. Tap a step to change it in its pop-up; conditions open theirs |
| **Map** | The places this document links to. Click a place to walk to it; the row of places at the top steps back. A bag, such as *one drawn from events*, opens into each place it may draw |
| **List** | A file that is only lines to draw from, one line at a time |
| **Text** | The whole file as written. While its header cannot be read, the other tabs wait and your text is kept exactly as typed |

**Seekers.** **Choose…** next to a flag, stat, item, lore entry or place, and **🔎 Seek…** in the toolbar, show every one of that kind in the game (remembered values too) and every place that sets, keeps, clears, changes, gives or checks it.

**On a phone** (or any window narrower than 1024 pixels) the editor is one column: **☰** opens the documents, **⚠** the problems, and **⋯** the rest of the toolbar.

**Problems** open the document at the spot they are about. A header is rewritten only when you change one of its values; rewriting drops its `#` comments, so the editor asks once before it does.

**Checking the engine and the editor.** With `start.bat` running, `http://127.0.0.1:8000/tests/` runs every test against `game-example/files/`; `powershell -File tests\headless.ps1` runs the same tests without a window.

## 1. Documents

A game is a folder of `.md` (or `.txt`) files. Each file has metadata between two `---` lines, and prose below:

```
---
name: Warden
mark: /drawuniquefrom(symbols)
---
You kept a gate for someone. The brand **{{mark}}** on your palm opened it.
```

- Folder names are up to you. The engine does not require any.
- A document's name is its file name without the extension. Refer to it by name (`warden`), by path (`classes/warden`), or relative to the current file (`./causeway`, `../marsh/causeway`).
- A subfolder with an `index.md` counts as **one** document, named after the folder. This is how you make a self-contained section.
- You can add any key you like and use it later as `{{document.key}}`.
- Capital letters, spaces, dashes and underscores do not matter in keys: `WorldName` and `world-name` are the same.
- Indent with spaces. A comment is `# ` with a space after it. Put quotes around a value that starts with `{{`, `"`, `[` or `{`, or a list item that has `: ` in it. For long text use `|`:

```
say: |
  First paragraph.

  Second paragraph.
```

## 2. How a game is built

**`game.md` starts the chain.** Every value is either literal or a command:

```
WorldName: hello world                      it is that text
WorldName: /drawuniquefrom(world-names)     it is drawn when the run is built
```

| Command | Gives |
|---|---|
| `/drawuniquefrom(bag)` | One thing from the bag, never repeated in the same run |
| `/drawfrom(bag)` | One thing, which goes back in the bag |
| `/all(bag)` | Everything in the bag, as a list |
| `/doc(name)` | One specific document |
| `/roll(2d6 + 1)` or `/calc(...)` | The result of a calculation |

- A **bag** is a folder (its documents) or a file (its lines, or only the lines starting with `- ` if there are any), or a **table** (below).
- A **table** (`type: table`) draws some things more often than others. Each row of `entries` is a map with a `weight` (a whole number, 0 or more; 1 when left out) and one of: `pick: sword` (one element), `tag: gem` (every element carrying it, sharing the weight equally), `table: rare-loot` (another table, giving its own rows by their chances) or `nothing: true` (nothing comes out). A row's chance is its weight over the total:

  ```
  type: table
  entries:
    - pick: coin
      weight: 10
    - tag: gem
      weight: 2
    - nothing: true
      weight: 5
  ```

  `/drawfrom(chest)` draws by the weights; `/drawuniquefrom(chest)` never gives the same element twice in a run, and says the table ran out when only *nothing* is left; `/all(chest)` gives every element, without weights. In an effect, `gain: /drawfrom(chest)` draws again each time. The checker names a row that is none of these, a weight that is not a whole number, a name or tag that is not there, a table with nothing to give, and a table that reaches itself.
- Draw several with a number: `/drawuniquefrom(sections, 2)`. Filter by tag: `/drawfrom(encounters, tag=night)`, which uses `tags: night, water` in the documents.
- Draw by tag from the whole game: start with the tag instead of a bag, `/drawuniquefrom(tag=foe)` or `/all(tag=foe, tag=night)`. Every document carrying all the tags can come out, except `game.md` and the index documents of folders; if none does, the checker says so.
- Commands can depend on earlier values: `/drawfrom({{biome}}-names)`.

**Which documents join a run:**

1. `game.md` is built first, at step 0, along with everything it names.
2. Then every document with `step: 1`, then `step: 2`, and so on. A document with a step always joins, at that step.
3. A document **without** a step joins only when something pulls it: a command, an adjacent location, an effect. Leave `step` out for anything that waits in a bag.

`available: unlocked(drowned)` keeps a document out of the bags and steps until the condition is true.

Use **Author view** while playing to see each step, who pulled each document and what each command gave. It also has the seed: the same seed, files and permanent unlocks build the same run.

## 3. game.md

| Key | Use |
|---|---|
| `title` | Name of the game. Saves are stored under it, so keep it unique and do not change it |
| `start` | The scene or location where play opens (required) |
| `actions` | Actions offered in every location |
| `on-start` | Effects once, when play begins, before the first place is entered: starting values (`set:`), what the player starts with (`gain:`). In Workshop mode: the game card's **When play begins:** pin |
| `on-turn` | Effects after every decision |
| `labels` | Replaces interface words: `begin`, `continue`, `new-run`, `leave`, `menu` (the name of the ⋯ button that holds Author view, `new-run` and `leave` while playing), `stats`, `inventory`, `empty-inventory`, `tools`, `consumables`, `use`, `back`, `journal`, `chronicle`, `exits`, `visited`, `inaccessible`, `unlocked`, `the-end`, `story`, `more`, `empty-journal`, `empty-chronicle` |
| `results` | How the results of a decision are shown: `popup` (default) or `inline`, above the next text |
| `theme` | Colours: `ground`, `ink`, `faint`, `line`, `accent`, `warn`, and `scheme: dark` or `light` |

The prose of `game.md` is the title screen.

## 4. Types of document

Any document can have `name`. Without it, the file name is used.

**`type: stat`** is a number of the character. It must join the run, so give it a `step`.
`start`, `min` (0 unless you say otherwise, or `none`), `max`, `display: bar | number | hidden`, `on-empty` (effects when it reaches its minimum), `index` (display order, lowest first; stats without one are listed after the rest).

**`type: location`**
- `adjacent: a, b` connects both ways. `exits: a` connects one way.
- `access: condition` makes it inaccessible while false, and `blocked` is the reason shown. `hidden: condition` hides it completely while true.
- `actions`, `on-enter`, `on-first-enter`, `on-turn`.

**`type: scene`** covers the location until it ends: an encounter, a dialogue, a menu.
- `actions`, `on-enter` and `on-first-enter`, as in a location. End it with the effect `return: true` or `go:`.
- `choices: /all(classes)` offers documents to choose from. Each one runs its own `on-choose`, then the scene runs its `on-choose`.
- `as: class` remembers the choice, so you can write `{{class.name}}` or `class == warden`.
- A document offered as a choice can have `choose-if` and `blocked`.

**`type: item`**
`kind: tool | consumable` (consumables are spent when used), `on-use`, `use-if`, `use-label`, `on-gain`, `passive: { might: 1 }` while carried.

**`type: lore`** is something to read. The effect `learn` puts it in the journal.

**Sections:** a document with `entrance: ./first-room` can be used wherever a location is expected, and leads to that room. So `adjacent: /drawuniquefrom(sections, 2)` attaches two random sections to a location.

## 5. Actions and effects

```
actions:
  - label: Force the gate
    if: might >= 2
    blocked: You are not strong enough.
    once: true
    do:
      - if: 1d20 + might >= 12
        then:
          - say: It gives.
          - open: courtyard
        else:
          - say: It does not, and your shoulder does.
          - stats: { blood: -1d4 }
```

When `if` is false, the action is hidden, or shown disabled if it has `blocked`. `free: true` makes it not count as a turn.

| Effect | Does |
|---|---|
| `say: text` | Tells the player something |
| `stats: { blood: -2 }` | Adds or subtracts |
| `set: { blood: 10 }` | Replaces |
| `gain: lantern` or `gain: { coin: 3 }` | Gives items. `lose` takes them |
| `learn: lore` | Adds lore to the journal |
| `go: place` | Moves to a location or opens a scene |
| `return: true` | Leaves the scene |
| `open: place`, `close: place` | Overrides `access` |
| `connect: [a, b]` | Makes two locations adjacent |
| `flag: name`, `unflag: name` | Remembers something for this run |
| `let: { rumour: /drawfrom(rumours) }` | Keeps a value to use as `{{rumour}}` |
| `unlock: name` | Remembers something **forever**, across runs |
| `end: text` or `end: { title: ..., text: ... }` | Ends the run |
| `if` / `then` / `else` | Chooses |

Commands inside effects happen when the effect happens, not when the run is built.

What one decision causes (`say`, changes to stats and items, lore, unlocks) is shown in a pop-up before the player reads on, or above the next text with `results: inline` in `game.md`. A decision that causes none of these shows nothing.

## 6. Conditions and text

> **MAJOR change to the file format:** `xor`, `nand` and `nor` are now words of conditions. A document called `xor`, `nand` or `nor` can no longer be named in a condition, and the checker says so: rename it.

Conditions use `and`, `or`, `not`, `xor` (exactly one of the two), `nand` (not both), `nor` (neither), `=`, `!=`, `<`, `>`, `<=`, `>=`, `+ - * / %`, stat names, and:

`has(item)`, `has(coin, 3)`, `count(coin)`, `flag(x)`, `visited(place)`, `at(place)`, `knows(lore)`, `drawn(document)` (is it in this run?), `unlocked(x)`, `turn()`, `runs()`, `min()`, `max()`, `abs()`, `floor()`, `ceil()`, `round()`.

Dice (`1d6`) work in effects. They do not work in text or in an action's own `if`, because those are read again every time the screen is drawn. Put spaces around a minus sign: `might - wits`. `xor`, `nand` and `nor` bind like `or`, looser than `and`: `a and b xor c` means `(a and b) xor c`. Use brackets when you mix them.

In prose:

- `{{WorldName}}`, `{{blood}}`, `{{warden.mark}}`
- `{{if has(lantern)}}...{{else}}...{{end}}`
- `*italic*`, `**bold**`, `# heading`, `- list`, `> quote`, `---`
- `[[the-toll]]` or `[[the-toll|the old debt]]` is a link that opens that document. Opening lore this way also adds it to the journal.

A word is looked up in this order: the current document, values kept with `let` or `as`, stats, `game.md`, and then any document with that name.

## 7. Changing the engine

- **A visual element** is one file in `elements/`: `inventory.html`, `stats.html`, `exits.html`... Colours and base type are in `theme.html`, and the page layout is in `app.html`. The page itself never scrolls: a region that may overflow is a `<div data-scroll>` inside a `.scroller`, which shows the player there is more. Reload the page to see a change.
- **A new visual element:** create `elements/my-thing.html`, add `"my-thing"` to the list in `index.html`, and place `<div data-element="my-thing"></div>` in `app.html`.

An element has up to three blocks, all optional. Their opening and closing tags go at the start of a line:

```html
<style>
  & { margin-bottom: 1rem; }        "&" is the element itself
  h2 { color: var(--accent); }      only affects h2 inside this element
</style>

<template>
  <h2>${label("journal")}</h2>
  <ul>${names.map((name) => html`<li>${name}</li>`)}</ul>
</template>

<script>
  element({
    data({ session: { run } }) {
      const names = run.state.known.map((key) => run.nameOf(key));
      return names.length > 0 && { names };
    },
    events: { "click li": (event, target) => console.log(target.textContent) },
  });
</script>
```

- `<template>` is HTML where `${...}` is JavaScript. It sees what `data` returns, plus `session`, `label` and `problems`. What you insert is escaped; write nested HTML as ``html`...` ``. A backtick or a backslash in the template is read as JavaScript.
- `data` returning `false` hides the element. Without `data`, the template is always shown.
- `events` are `"type selector"`, and `update(Engine)` runs before every redraw.
- `<style global>` applies to the whole page.
- **The editor's screens** are elements too, in `editor/elements/`, grouped in folders: `controls/` (fields and buttons used everywhere), `fields/`, `seekers/`, `shell/` (the document list, tabs, problems), `views/`, `popups/` (the condition, calculation and steps screens), `flows/` (quick flows) and `workshop/`. The `.js` files of the editor keep what it knows and does, and never build markup themselves (a test checks this).
- **A new editor element:** create `editor/elements/<folder>/<name>.html` and add `"<folder>/<name>"` to the list in `editor/element-list.js`. A view registers itself from its own `<script>` with `Editor.views.register({ id, label, order, applies, render: (doc, ctx) => Editor.ui.mount("views/<name>", { doc, ctx }) })`. Editor elements work like the player's, with these differences (see the top of `editor/elements.js`):
  - the template has exactly one root element, and sees `props` (what `Editor.ui.mount(name, props)` was given), `state`, `part(name, props)` to include another element, and `node(n)` to place a node made elsewhere;
  - `?disabled="${flag}"` writes a boolean attribute only when true, and `.value="${text}"` sets a live value;
  - a redraw patches the page in place, so the field being typed in keeps its text, cursor and focus; `data-key` keeps an item the same node when a list is reordered;
  - `data(props, el)` may register a function with `el.act(fn)` and put its number in `data-act`, `data-input` or `data-change`.
- **Before changing what an editor screen shows**, record its screens as they are: `powershell -ExecutionPolicy Bypass -File tests\record-screens.ps1` writes `tests/baseline/screens.json`, and the tests then check that every screen still shows the same text, names, states and focus order.
- **A new command** is a function in `engine/commands.js`. **A new effect** is a function in `engine/effects.js`. If the new effect names documents, add it to `DOCUMENT_EFFECTS` in `engine/schema.js`, and a new key with a special meaning to `ROLES` there, so the checker and the editor follow it too.
