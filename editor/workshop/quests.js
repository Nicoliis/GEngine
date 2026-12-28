/* Quests: the first chapter (the tutorial: it builds the author's own game), five teaching quests for the tools
   that come after it, and suggestions worked out from what the game lacks (spec US3, US7; research R10).
   A quest is data. It is done exactly when the game's files do what it asks, whichever editor made them so, so it
   is never stored per game; the author profile only remembers that it was done or skipped once (for the rank).
   Sample text is offered to keep or replace, in a neutral lamplight theme written for this. */
(() => {
  /* A step: what to do, the control it is about (outlined), and sample text to keep or replace. Steps are only
     guidance: the author moves through them with Next and Back; the quest itself is done when the files do it. */
  const step = (say, target, sample) => ({ say, target, ...(sample ? { sample } : {}) });
  const firstOf = (list) => list[0] ?? null;

  const CHAPTER = [
    {
      id: "q1-first-page", aim: "Name your game and write its first page.", teaches: "The game card",
      explain: "The game card holds the title and the first text the player reads, on the title screen.",
      unlocks: [], uses: ["card:game", "write"],
      steps: [
        step("Tap the game card at the top of the board.", "card:game"),
        step("Write a title on its top line.", "name", "The Last Lamp"),
        step("Write the opening: what the player reads before they begin.", "text", "The lamps of the old town go out one by one. Tonight, you carry the last flame."),
      ],
      done: (f) => f.titled,
      tryAt: () => null,
    },
    {
      id: "q2-somewhere-to-stand", aim: "Give the player somewhere to stand.", teaches: "Places",
      explain: "A place is somewhere the player can be. Play has to start somewhere, so the game card says which place comes first.",
      unlocks: [], uses: ["card:place", "write", "card:game"],
      steps: [
        step("Tap + New card, choose Place, and name it.", "new-card", "Lamp-lit square"),
        step("Write what the player sees there.", "text", "A square of wet cobbles around a cold iron lamp. Streets lead off into the dark."),
        step("Open the game card and pin \"Play starts at\" your new place.", "pin:starts-at"),
      ],
      done: (f) => Boolean(f.start) && f.places.includes(f.start),
      tryAt: ({ facts, path }) => path(facts.start),
    },
    {
      id: "q3-a-road-out", aim: "Give the player a road out.", teaches: "Paths",
      explain: "A path joins two places. A two-way path can be walked both ways; a one-way path only forwards.",
      unlocks: [], uses: ["paths", "card:place"],
      steps: [
        step("On your place, tap + Pin and choose \"Leads to\".", "add-pin"),
        step("Tap the blank and choose New… to make a second place.", "pin:leads-to", "Chandler's lane"),
        step("Flip the new card and write what is there.", "text", "A narrow lane where the candle-makers once worked. One shutter is still open."),
      ],
      done: (f) => f.reachable.filter((key) => f.locations.includes(key)).length >= 2 && f.paths >= 1,
      tryAt: ({ facts, path }) => path(facts.reachable.filter((key) => key !== facts.start && facts.locations.includes(key)).pop() ?? facts.start),
    },
    {
      id: "q4-something-to-carry", aim: "Give the player something to carry.", teaches: "Items, and things to do",
      explain: "An item is something the player carries. Something in the game has to give it: here, an action the player can take in a place.",
      unlocks: ["card:item", "give-take", "actions"], uses: ["write"],
      steps: [
        step("Tap + New card, choose Item, and name it.", "new-card", "Candle stub"),
        step("Write what it looks like.", "text", "A finger of tallow, still smelling of honey."),
        step("Open a place, tap + Pin, choose \"Player can\", and make it give the item.", "add-pin", "Take the candle"),
      ],
      done: (f) => f.itemsGiven.length >= 1,
      tryAt: ({ facts, usedAt }) => usedAt("item", firstOf(facts.itemsGiven), "gives"),
    },
    {
      id: "q5-something-to-watch", aim: "Give the player something to watch.", teaches: "Stats",
      explain: "A stat is a number the player keeps an eye on: courage, coins, warmth. Things in the game add to it or take from it.",
      unlocks: ["card:stat", "stat-change"], uses: ["actions", "card:item"],
      steps: [
        step("Tap + New card, choose Stat, and name it.", "new-card", "Warmth"),
        step("Pin where it starts and its limits.", "pin:stat-range"),
        step("Make something change it: an item when used, or something the player can do.", "add-pin"),
      ],
      done: (f) => f.statsChanged.length >= 1,
      tryAt: ({ facts, usedAt }) => usedAt("stat", firstOf(facts.statsChanged), "adds") ?? usedAt("stat", firstOf(facts.statsChanged), "sets"),
    },
    {
      id: "q6-a-choice-that-matters", aim: "Give the player a choice that matters.", teaches: "Scenes",
      explain: "A scene takes over until the player leaves it. Offer two actions that lead to different things, and the choice matters.",
      unlocks: ["card:scene"], uses: ["actions", "stat-change", "give-take", "paths"],
      steps: [
        step("Tap + New card, choose Scene, and name it.", "new-card", "The night watchman"),
        step("Write the moment.", "text", "A watchman with a dark lantern blocks the lane. \"Nobody walks after curfew,\" he says."),
        step("Pin two \"Player can\" actions that do different things.", "add-pin", "Offer him a light"),
        step("Lead the player to the scene: a path or a \"go to\" result from a place.", "add-pin"),
      ],
      done: (f) => f.scenesWithChoice.length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.scenesWithChoice)),
    },
    {
      id: "q7-a-locked-door", aim: "Lock a door behind a key.", teaches: "Conditions",
      explain: "A place can be locked until something is true, such as carrying an item. The message tells the player what it takes.",
      unlocks: ["conditions"], uses: ["give-take", "card:item", "paths"],
      steps: [
        step("Open a place and tap + Pin, then choose \"Locked until\".", "add-pin"),
        step("Choose what opens it, such as carrying an item the game gives.", "pin:locked-until"),
        step("Write what the player is told while it is locked.", "pin:locked-until", "The gate is chained. The chain has a lock shaped like a flame."),
      ],
      done: (f) => f.meetableLocks.length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.meetableLocks)),
    },
    {
      id: "q8-the-end", aim: "Give the story an end.", teaches: "Endings",
      explain: "An ending finishes the run, with a title and a last line. Put it somewhere the player can get to.",
      unlocks: ["endings"], uses: ["actions"],
      steps: [
        step("Open a place the player can reach, tap + Pin, choose \"Player can\".", "add-pin", "Light the last lamp"),
        step("Add the result \"End the story\" and write its words.", "pin:player-can", "The flame catches. One by one, the streets remember their light."),
      ],
      done: (f) => f.reachableEndings.length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.reachableEndings)?.doc),
    },
  ];

  const TEACHING = [
    {
      id: "t-lore", aim: "Teach the player a secret.", teaches: "Lore and the journal",
      explain: "Lore is something the player learns. Once taught, it stays in the journal, and conditions can ask whether the player knows it.",
      unlocks: ["card:lore"], uses: ["actions"],
      steps: [
        step("Tap + New card, choose Lore, and write it.", "new-card", "The lamplighters' oath"),
        step("Make something teach it: a \"Player can\" action with the result \"teach\".", "add-pin", "Read the inscription"),
      ],
      done: (f) => f.loreTaught.length >= 1,
      tryAt: ({ facts, usedAt }) => usedAt("lore", firstOf(facts.loreTaught), "teaches"),
    },
    {
      id: "t-secret", aim: "Hide a place until something is true.", teaches: "Secret places",
      explain: "A secret place does not show at all until its condition is true, unlike a locked place, which shows but cannot be entered.",
      unlocks: ["secret"], uses: ["conditions"],
      steps: [step("Open a place, tap + Pin, choose \"Hidden until\", and choose what reveals it.", "add-pin")],
      done: (f) => f.secretPlaces.length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.secretPlaces)),
    },
    {
      id: "t-flags", aim: "Remember something, and check it later.", teaches: "Flags",
      explain: "A flag remembers that something happened in this run. Conditions can check it later: \"only if the watchman was bribed\".",
      unlocks: ["flags"], uses: ["actions", "conditions"],
      steps: [
        step("In a \"Player can\" action, add the result \"± A flag\" (Remember) and name what happened.", "add-pin", "bribed-watchman"),
        step("Somewhere else, use it in a condition: only if it is remembered.", "add-pin"),
      ],
      done: (f) => f.flagsSet.some((flag) => f.flagsChecked.includes(flag)),
      tryAt: () => null,
    },
    {
      id: "t-branch", aim: "Make an outcome depend on something.", teaches: "Only if… otherwise",
      explain: "A result can go two ways: \"Only if the player carries the lamp, then … otherwise …\". It is checked once, when the player does the action. Results you have already written can be moved into it with ☰.",
      unlocks: ["branch"], uses: ["actions", "conditions"],
      steps: [
        step("In a \"Player can\" action, tap \"+ Add a result\" and choose \"Only if… otherwise\".", "add-result"),
        step("Tap \"+ Choose what it needs…\" and choose what it checks: an item carried, a stat, something remembered…", "add-check"),
        step("Add a result under \"then:\" and another under \"otherwise:\", or move results already written into them with ☰.", "add-result"),
      ],
      done: (f) => (f.decisionCount ?? 0) >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.branches)),
    },
    {
      id: "t-dice", aim: "Let a roll of the dice decide.", teaches: "Sums and dice rolls",
      explain: "A result can depend on a roll: \"Only if Nerve + 5 is less than 1d12 − 1, then … otherwise …\". The dice are rolled once, each time the player does it, so the same action can go either way. (Dice cannot go in an action's own \"only if\": that is read every time the screen is drawn.)",
      unlocks: ["dice"], uses: ["actions", "conditions", "branch", "card:stat"],
      steps: [
        step("In a \"Player can\" action, tap \"+ Add a result\" and choose \"Only if… otherwise\".", "add-result"),
        step("Tap \"+ Choose what it needs…\", choose \"Compare stats, sums or dice rolls\", pick a stat and use ± to add a number: Nerve + 5. On the right, tap ± and change it to a dice roll, 1 d 12, then add a number with the sign −.", "add-term"),
        step("Add a result under \"then:\" and another under \"otherwise:\": what happens when the roll goes each way.", "add-result"),
      ],
      done: (f) => f.rolls.length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.rolls)),
    },
    /* Spec 006: tags and pulls, and the values a card carries. */
    {
      id: "t-pulls", aim: "Let chance decide who you meet.", teaches: "Tags and pulling",
      explain: "Tag a few cards alike (\"foe\"), then pull one of them into a name on the game card: each run meets a different one, and any text can say which with + Insert.",
      unlocks: ["tags-pulls"], uses: ["card:item", "card:page"],
      steps: [
        step("Make two or three small cards of one kind with + New card: the ones chance will choose from.", "new-card", "A wolf"),
        step("On each of them, + Pin › Tags, and give them the same tag.", "add-tag", "foe"),
        step("On the game card, + Pin › Pull from…: \"one, never twice\" of the elements with that tag, and store it into a name.", "pull-source", "foe"),
        step("On a place, tap + Insert in its text and choose that name: the text now says which one was pulled.", "insert"),
      ],
      done: (f) => {
        const shared = Object.entries(f.tags ?? {}).filter(([, keys]) => keys.length >= 2).map(([tag]) => tag);
        return (f.pulls ?? []).some((p) => p.tags.some((tag) => shared.includes(tag)) && (f.pullUses ?? []).includes(p.name));
      },
      tryAt: ({ facts, path }) => {
        const used = (facts.pulls ?? []).find((p) => (facts.pullUses ?? []).includes(p.name));
        return used ? path(used.key) : null;
      },
    },
    {
      id: "t-values", aim: "Give something a price.", teaches: "Values",
      explain: "A card can carry numbers of its own, such as a price. Its own checks and results read them (\"only if Coin is at least its price\"), and so does whoever pulls it.",
      unlocks: ["values"], uses: ["actions", "conditions", "stat-change"],
      steps: [
        step("On a place or a page, + Pin › Values, add \"price\" and give it a number.", "add-value", "price"),
        step("In a \"Player can\" action of the same card, make it need something: Coin is at least, then ± › a value › its price.", "add-check"),
        step("Add a result that takes away its price from Coin: + Add a result › ± A stat, then 𝑥 › its price.", "add-result"),
      ],
      done: (f) => (f.valuesRead ?? []).length >= 1,
      tryAt: ({ facts, path }) => path(firstOf(facts.valuesRead ?? [])),
    },
    /* Spec 007: weighted tables. */
    {
      id: "t-tables", aim: "Make some things rarer than others.", teaches: "Tables",
      explain: "A table lists what can come out, each with a weight: a row that weighs 5 comes out five times as often as one that weighs 1. A whole tag can be one row (its cards share the weight), and so can nothing at all. Pull from it, or give one from it each time something happens.",
      unlocks: ["tables"], uses: ["card:item", "give-take"],
      steps: [
        step("+ New card › Table: the things that can come out.", "new-card", "Chest"),
        step("On it, + element (or + tag) a few times, then type a bigger weight for the common ones: the chance is shown beside each.", "add-row"),
        step("Where something happens, + Add a result › Give one from a table…, and choose it. (Or + Pin › Pull from… › A table…)", "add-result"),
      ],
      done: (f) => (f.weightedTables ?? []).some((key) => (f.tableUses ?? []).includes(key)),
      tryAt: ({ facts, path }) => path(firstOf((facts.weightedTables ?? []).filter((key) => (facts.tableUses ?? []).includes(key)))),
    },
  ];

  const ALL = [...CHAPTER, ...TEACHING];

  const get = (id) => ALL.find((quest) => quest.id === id) ?? null;

  /* The first chapter quest neither done by the game's files nor skipped while this game is open; null once the
     chapter is complete. A skip belongs to the moment, not to the author: reopening the game offers the quest again
     (skipped: the ids skipped in this session of this game). */
  const current = (facts, profile, skipped = []) => CHAPTER.find((quest) => !quest.done(facts) && !skipped.includes(quest.id)) ?? null;
  const chapterComplete = (facts, profile) => current(facts, profile) === null;

  /* Suggestions after the chapter: health gaps first, then things not used yet, then tools still locked (≤ 3). */
  const suggest = (facts, profile, hidden = new Map(), nameOf = (key) => key) => {
    const out = [];
    const gap = (id, aim, teaches, done, fingerprint, tryKey) => out.push({
      id, aim, teaches, explain: "", unlocks: [], uses: [], steps: [], done, fingerprint, tryAt: ({ path }) => path(tryKey),
    });
    for (const key of facts.unreachable) gap(`s-unreachable-${key}`, `${nameOf(key)} cannot be reached: lead a path to it.`, "Paths", (f) => !f.unreachable.includes(key), JSON.stringify(facts.unreachable), key);
    for (const key of facts.deadEnds) gap(`s-dead-end-${key}`, `There is no way onward from ${nameOf(key)}: pin a path out, or an ending.`, "Paths", (f) => !f.deadEnds.includes(key), JSON.stringify(facts.deadEnds), key);
    if (facts.places.length && !facts.reachableEndings.length) gap("s-no-ending", "The story has no ending the player can reach: give it one.", "Endings", (f) => f.reachableEndings.length > 0, String(facts.endings.length), null);
    for (const key of facts.statsNever) gap(`s-stat-never-${key}`, `Nothing ever changes ${nameOf(key)}: make something cost it or add to it.`, "Changing stats", (f) => !f.statsNever.includes(key), JSON.stringify(facts.statsNever), key);
    for (const key of facts.itemsNever) gap(`s-item-never-${key}`, `Nobody gives ${nameOf(key)}: make something give it.`, "Giving and taking", (f) => !f.itemsNever.includes(key), JSON.stringify(facts.itemsNever), key);
    for (const key of facts.loreNever) gap(`s-lore-never-${key}`, `Nothing teaches ${nameOf(key)}: make something teach it.`, "Lore", (f) => !f.loreNever.includes(key), JSON.stringify(facts.loreNever), key);
    const open = Editor.workshop.tools.unlocked(profile);
    for (const quest of TEACHING) if (quest.unlocks.some((id) => !open.has(id)) && !quest.done(facts)) out.push({ ...quest, fingerprint: "locked" });
    return out.filter((quest) => hidden.get(quest.id) !== quest.fingerprint && !quest.done(facts)).slice(0, 3);
  };

  /* Quests (chapter and teaching, plus the suggestions given) done now that the profile has not recorded yet.
     The profile keeps them for good: undoing the change later does not take back the rank or the tools. */
  const newlyDone = (facts, profile, suggestions = []) => [...ALL, ...suggestions]
    .filter((quest) => !profile.questsDone.includes(quest.id) && quest.done(facts)).map((quest) => quest.id);
  /* What recording them changes in the profile: their ids, and the tools they teach. */
  const record = (profile, ids, suggestions = []) => {
    for (const id of ids) {
      if (!profile.questsDone.includes(id)) profile.questsDone.push(id);
      const quest = get(id) ?? suggestions.find((s) => s.id === id);
      for (const tool of quest?.unlocks ?? []) if (!profile.unlocked.includes(tool)) profile.unlocked.push(tool);
    }
    return profile;
  };
  /* Skip, I know this: the quest's tools are unlocked, and the profile counts it for the rank. Which quest the note
     shows next is the caller's (workshop.js keeps the skips of the game open now, and forgets them when it closes). */
  const skip = (profile, id) => {
    if (!profile.skipped.includes(id)) profile.skipped.push(id);
    for (const tool of get(id)?.unlocks ?? []) if (!profile.unlocked.includes(tool)) profile.unlocked.push(tool);
    return profile;
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.quests = { chapter: CHAPTER, teaching: TEACHING, get, current, chapterComplete, suggest, newlyDone, record, skip };
})();
