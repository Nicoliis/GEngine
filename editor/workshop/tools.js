/* The tools of Workshop mode: what can be offered for making something new, which quest teaches each, and which are
   there from the start (spec US4). A tool that is locked is only hidden from what is offered: whatever a game already
   holds is always shown. While a quest is in progress, the tools it teaches and uses are lent to the author.
   Also the "How this works" tip for each kind of card. */
(() => {
  const LIST = [
    { id: "card:game", label: "The game card", explain: "The title, the opening text, and where play starts.", start: true },
    { id: "card:place", label: "Places", explain: "Somewhere the player can be.", start: true },
    { id: "card:page", label: "Pages", explain: "Plain text: a note, a choice, something to read.", start: true },
    { id: "paths", label: "Paths", explain: "Ways between places, both ways or one way.", start: true },
    { id: "write", label: "Writing", explain: "Text the player reads, and lines that tell the player something.", start: true },
    { id: "play", label: "Play test", explain: "Try the game, with its own saves.", start: true },
    { id: "card:item", label: "Items", explain: "Things to carry and use.", quest: "q4-something-to-carry" },
    { id: "give-take", label: "Giving and taking", explain: "Give the player an item, or take it away.", quest: "q4-something-to-carry" },
    { id: "actions", label: "Things to do", explain: "What the player can do in a place, and what happens on entering.", quest: "q4-something-to-carry" },
    { id: "card:stat", label: "Stats", explain: "Numbers the player watches: food, courage, coins.", quest: "q5-something-to-watch" },
    { id: "stat-change", label: "Changing stats", explain: "Add to a stat, take from it, or set it.", quest: "q5-something-to-watch" },
    { id: "card:scene", label: "Scenes", explain: "A moment that takes over until the player leaves it.", quest: "q6-a-choice-that-matters" },
    { id: "conditions", label: "Conditions", explain: "Only when something is true: locked doors, actions that need something.", quest: "q7-a-locked-door" },
    { id: "endings", label: "Endings", explain: "Where the story ends.", quest: "q8-the-end" },
    { id: "card:lore", label: "Lore", explain: "Something the player learns, kept in the journal.", quest: "t-lore" },
    { id: "secret", label: "Secret places", explain: "A place hidden until something is true.", quest: "t-secret" },
    { id: "flags", label: "Flags", explain: "Remember that something happened, and check it later.", quest: "t-flags" },
    { id: "branch", label: "Only if… otherwise", explain: "A result that goes two ways: only if something is true, then this, otherwise that.", quest: "t-branch" },
    { id: "dice", label: "Sums and dice rolls", explain: "Checks that add stats and numbers, and results that roll dice: \"Only if Nerve + 5 is less than 1d12 − 1, then … otherwise …\".", quest: "t-dice" },
    { id: "tags-pulls", label: "Tags and pulling", explain: "Tags on cards, and pulling one or more of them into a name, different each run.", quest: "t-pulls" },
    { id: "tables", label: "Tables", explain: "Cards that give some things more often than others.", quest: "t-tables" },
    { id: "values", label: "Values", explain: "Numbers and words a card carries, read by its own checks and results.", quest: "t-values" },
  ];
  const START = LIST.filter((tool) => tool.start).map((tool) => tool.id);

  /* The tool that makes each kind of card. */
  const CARD_TOOL = { game: "card:game", place: "card:place", page: "card:page", item: "card:item", stat: "card:stat", scene: "card:scene", lore: "card:lore", table: "tables" };

  const unlocked = (profile) => new Set([...START, ...(profile?.unlocked ?? [])]);
  /* Every tool unlocked for good (lent ones do not count): then "More tools…" has nothing to show and is left out. */
  const allUnlocked = (profile) => { const set = unlocked(profile); return LIST.every((tool) => set.has(tool.id)); };
  /* quest: the quest in progress, if any. */
  const offered = (profile, quest) => {
    const set = unlocked(profile);
    for (const id of [...(quest?.unlocks ?? []), ...(quest?.uses ?? [])]) set.add(id);
    return set;
  };

  const TIPS = {
    game: { text: "The game card holds the title and the first text the player reads, on the title screen. It also says where play starts.", example: "The Lamplighter's Errand: play starts in the village square." },
    place: { text: "A place is somewhere the player can stand. Paths join places, and things to do there are pinned to it.", example: "The Market leads to the Gate. Player can buy bread." },
    scene: { text: "A scene takes over the screen until the player leaves it: a meeting, a choice, a storm. Each thing the player can do is an action.", example: "A fox on the road: feed it, or shoo it away." },
    item: { text: "An item is something the player carries. It can be used up when used, or kept, and using it can change things.", example: "Bread: used up when used, adds 3 to Food." },
    stat: { text: "A stat is a number the player watches. Things in the game add to it or take from it, and something can happen when it runs out.", example: "Food starts at 5. When it runs out: the story ends." },
    lore: { text: "Lore is something the player learns. Once taught, it stays in the journal, and conditions can check whether the player knows it.", example: "The old song: taught by reading the marker." },
    list: { text: "A list is lines to draw from at random, such as names or greetings. Lists are made in the advanced editor.", example: "Greetings: Good morning. Well met. You again?" },
    page: { text: "A page is plain text: something to read, or something offered as a choice in a scene.", example: "The smith: strong arms, few words." },
    section: { text: "A section is a folder of places with its own entrance. It is used wherever a place is expected.", example: "The woods: their entrance is the clearing." },
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.tools = {
    list: LIST,
    START,
    CARD_TOOL,
    get: (id) => LIST.find((tool) => tool.id === id) ?? null,
    all: () => LIST.map((tool) => tool.id),
    unlocked,
    allUnlocked,
    offered,
    TIPS,
  };
})();
