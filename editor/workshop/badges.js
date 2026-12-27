/* Badges: milestones of a game, worked out from its files every time, like its health (spec US6). A game has a
   badge exactly while it meets it: nothing about badges is stored, in the profile or anywhere else. They only
   celebrate: they never block or unlock anything. */
(() => {
  const LIST = [
    { id: "first-place", name: "First place", hint: "Make a place for the player to stand in.", earned: (f) => f.locations.length >= 1 },
    { id: "first-string", name: "First string", hint: "Join two places with a path.", earned: (f) => f.paths >= 1 },
    { id: "first-branch", name: "First branch", hint: "Make something happen only if, otherwise something else.", earned: (f) => f.branches.length >= 1 },
    { id: "locked-door", name: "Locked door", hint: "Lock a place until the player has what it takes.", earned: (f) => f.lockedPlaces.length >= 1 },
    { id: "secret-place", name: "A secret place", hint: "Hide a place until something is true.", earned: (f) => f.secretPlaces.length >= 1 },
    { id: "three-endings", name: "Three endings", hint: "Give the story three different endings.", earned: (f) => f.endings.length >= 3 },
    { id: "lore-keeper", name: "Lore keeper", hint: "Write five lore entries.", earned: (f) => f.lore.length >= 5 },
    { id: "roll-of-dice", name: "A roll of the dice", hint: "Let chance decide something: a draw or a dice roll.", earned: (f) => f.draws.length >= 1 || f.dice.length >= 1 || (f.rolls ?? []).length >= 1 },
    { id: "never-forget", name: "Never forget", hint: "Remember something forever, across runs.", earned: (f) => f.unlocks.length >= 1 },
    { id: "clean-desk", name: "Clean desk", hint: "Ten or more documents and no problems.", earned: (f) => f.documents >= 10 && f.problems === 0 },
  ];

  /* Milestone ladders: the same kind of badge at growing counts. Each step is its own badge (so it is earned and
     kept like any other), and the Badges sheet shows a ladder as one row. */
  const BIG = [10, 25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  const MID = [10, 25, 50, 100, 200, 300, 400, 500];
  const SMALL = [5, 10, 25, 50, 100];
  const count = (n) => n.toLocaleString("en");
  const LADDERS = [
    { id: "places", name: "Map maker", what: "reachable places", hint: (n) => `Let the player reach ${n} places.`, count: (f) => f.reachable.length, at: BIG },
    { id: "actions", name: "Many hands", what: "actions", hint: (n) => `Give the player ${n} things to do.`, count: (f) => f.actionCount ?? 0, at: BIG },
    { id: "lore", name: "Chronicler", what: "pieces of lore", hint: (n) => `Write ${n} lore entries.`, count: (f) => f.lore.length, at: BIG },
    { id: "paths", name: "String puller", what: "paths between places", hint: (n) => `Join places with ${n} paths.`, count: (f) => f.paths, at: BIG },
    { id: "decisions", name: "Forking paths", what: "branching decisions", hint: (n) => `Make ${n} things happen only if, otherwise something else.`, count: (f) => f.decisionCount ?? 0, at: MID },
    { id: "items", name: "Collector", what: "items", hint: (n) => `Make ${n} items.`, count: (f) => f.items.length, at: MID },
    { id: "scenes", name: "Playwright", what: "scenes", hint: (n) => `Write ${n} scenes.`, count: (f) => f.scenes.length, at: MID },
    { id: "stats", name: "Keeping score", what: "stats", hint: (n) => `Track ${n} stats.`, count: (f) => f.stats.length, at: SMALL },
    { id: "endings", name: "Many endings", what: "endings", hint: (n) => `Give the story ${n} different endings.`, count: (f) => f.endings.length, at: SMALL },
    { id: "secrets", name: "Secret keeper", what: "secret places", hint: (n) => `Hide ${n} places until something is true.`, count: (f) => f.secretPlaces.length, at: [5, 10, 25, 50] },
    { id: "locks", name: "Locksmith", what: "locked places", hint: (n) => `Lock ${n} places until the player has what it takes.`, count: (f) => f.lockedPlaces.length, at: [5, 10, 25, 50] },
    { id: "words", name: "Wordsmith", what: "words written", hint: (n) => `Write ${n} words in your cards.`, count: (f) => f.wordCount ?? 0,
      at: [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000] },
  ].map((ladder) => ({
    ...ladder,
    steps: ladder.at.map((n) => ({
      id: `${ladder.id}-${n}`, ladder: ladder.id, at: n, name: `${ladder.name}: ${count(n)} ${ladder.what}`,
      hint: ladder.hint(count(n)), earned: (f) => ladder.count(f) >= n,
    })),
  }));
  const ALL = [...LIST, ...LADDERS.flatMap((ladder) => ladder.steps)];

  /* The badges this game has now. */
  const earnedBy = (facts) => ALL.filter((badge) => badge.earned(facts)).map((badge) => badge.id);
  /* The badges it has now that it did not have before (a Set of ids): the ones to celebrate. */
  const newlyEarned = (facts, before = new Set()) => earnedBy(facts).filter((id) => !before.has(id));

  Editor.workshop = Editor.workshop ?? {};
  /* Of several badges earned at once, the ones worth a celebration: a single badge, or a ladder's highest new step. */
  const worthCelebrating = (ids) => ids.filter((id) => {
    const badge = ALL.find((b) => b.id === id);
    return !badge?.ladder || !ids.some((other) => { const b = ALL.find((x) => x.id === other); return b?.ladder === badge.ladder && b.at > badge.at; });
  });

  Editor.workshop.badges = {
    list: ALL, singles: LIST, ladders: LADDERS, count,
    get: (id) => ALL.find((badge) => badge.id === id) ?? null, earnedBy, newlyEarned, worthCelebrating,
  };
})();
