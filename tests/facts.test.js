/* Facts, health, quests, badges and suggestions: worked out from the files of game-example, tests/broken, and a
   game built here step by step the way the first chapter builds one (specs/004-workshop-mode/contracts/progress.md). */
(() => {
  group("Workshop: facts, health, quests and badges");

  const { facts: factsOf, health, quests, badges, profile: profiles } = Editor.workshop;

  /* A game as the editor checks it: library, index of references, problems, then the facts. */
  const examine = (files) => {
    const library = Fixtures.library(files);
    try {
      Engine.check(library);
      Engine.Run.create(library, { runs: 0, unlocks: {} }, "editor");
    } catch (error) {
      if (!(error instanceof Engine.AuthorError)) throw error;
      Engine.problems.add(error.message);
    }
    const problems = [...Engine.problems.list];
    Editor.refs.build(library);
    return factsOf(Editor.refs, library, problems);
  };
  const emptyProfile = () => ({ v: 1, unlocked: [], questsDone: [], skipped: [], badges: {}, mode: "workshop", view: null });
  const doneIds = (facts) => quests.chapter.filter((quest) => quest.done(facts)).map((quest) => quest.id.slice(0, 2));

  /* The first chapter, one quest at a time: each entry adds or replaces files. */
  const doc = (meta, body = "") => `---\n${meta}\n---\n${body}\n`;
  const STEPS = [
    { "game.md": "---\ntitle: Untitled game\n---\n" },
    { "game.md": doc("title: The Last Lamp", "Tonight, you carry the last flame.") },
    { "game.md": doc("title: The Last Lamp\nstart: square", "Tonight, you carry the last flame."), "places/square.md": doc("type: location", "Wet cobbles.") },
    { "places/square.md": doc("type: location\nadjacent: lane", "Wet cobbles."), "places/lane.md": doc("type: location", "A narrow lane.") },
    { "items/candle.md": doc("type: item", "A finger of tallow."), "places/square.md": doc("type: location\nadjacent: lane\nactions:\n  - label: Take the candle\n    do:\n      - gain: candle", "Wet cobbles.") },
    { "stats/warmth.md": doc("type: stat\nstep: 1\nstart: 3"), "items/candle.md": doc("type: item\nkind: consumable\non-use:\n  - stats: { warmth: 1 }", "A finger of tallow.") },
    { "scenes/watchman.md": doc("type: scene\nactions:\n  - label: Offer him a light\n    do:\n      - stats: { warmth: -1 }\n      - return: true\n  - label: Run\n    do:\n      - go: square", "A watchman blocks the lane."),
      "places/lane.md": doc("type: location\nactions:\n  - label: Walk on\n    do:\n      - go: watchman", "A narrow lane.") },
    { "places/gate.md": doc("type: location\naccess: has(candle)\nblocked: The gate is chained.", "An iron gate."), "places/lane.md": doc("type: location\nadjacent: gate\nactions:\n  - label: Walk on\n    do:\n      - go: watchman", "A narrow lane.") },
    { "places/gate.md": doc("type: location\naccess: has(candle)\nblocked: The gate is chained.\nactions:\n  - label: Light the last lamp\n    do:\n      - end: The streets remember their light.", "An iron gate.") },
  ];
  const build = (upTo) => {
    const files = new Map();
    for (const step of STEPS.slice(0, upTo + 1)) for (const [path, text] of Object.entries(step)) files.set(path, text);
    return [...files].map(([path, text]) => ({ path, text }));
  };

  test("game-example: every chapter quest is done and health is 100%", async () => {
    const facts = examine(await Fixtures.game());
    equal(doneIds(facts), ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"]);
    const result = health(facts);
    equal(result.checks.filter((check) => check.status === "fail").map((check) => `${check.id}: ${check.say}`), []);
    equal(result.percent, 100);
  });

  test("the chapter built step by step: each quest is done at its own step, and not before", () => {
    STEPS.forEach((_, i) => {
      const facts = examine(build(i));
      equal(doneIds(facts), quests.chapter.slice(0, i).map((quest) => quest.id.slice(0, 2)), `after step ${i}`);
    });
  });

  test("a quest done once stays in the profile after the change is undone", () => {
    const profile = emptyProfile();
    const done = examine(build(4));
    quests.record(profile, quests.newlyDone(done, profile));
    assert(profile.questsDone.includes("q4-something-to-carry"), "quest 4 recorded");
    assert(profile.unlocked.includes("card:item"), "its tools unlocked");
    const undone = examine(build(3));
    assert(!quests.chapter[3].done(undone), "quest 4 is not done without the item");
    assert(profile.questsDone.includes("q4-something-to-carry") && profile.unlocked.includes("card:item"), "the profile keeps it");
  });

  test("a quest's steps tick themselves off from the files, and the next one is named", () => {
    const q4 = quests.chapter[3];
    const files = build(3);
    equal(quests.progress(q4, examine(files)), { done: [false, false, false], next: 0 });
    const item = [...files, { path: "items/candle.md", text: doc("type: item") }];
    equal(quests.progress(q4, examine(item)).next, 1, "made the item: next, write about it");
    const written = [...files, { path: "items/candle.md", text: doc("type: item", "A finger of tallow.") }];
    equal(quests.progress(q4, examine(written)).next, 2, "wrote it: next, make something give it");
    equal(quests.progress(q4, examine(build(4))), { done: [true, true, true], next: null });
  });

  test("the current quest skips what is done or skipped", () => {
    const facts = examine(build(1));
    equal(quests.current(facts, emptyProfile()).id, "q2-somewhere-to-stand");
    const profile = quests.skip(emptyProfile(), "q2-somewhere-to-stand");
    equal(quests.current(facts, profile).id, "q3-a-road-out");
    assert(profile.unlocked.length === 0, "quest 2 teaches no new tool");
    equal(quests.skip(emptyProfile(), "q4-something-to-carry").unlocked, ["card:item", "give-take", "actions"]);
  });

  test("health: unreachable places and dead ends are named; checks that do not apply do not count", async () => {
    const facts = examine(await Fixtures.broken());
    const result = health(facts);
    const check = (id) => result.checks.find((c) => c.id === id);
    equal(check("reachable").status, "fail");
    assert(check("reachable").docs.includes("places/island"), `island named: ${check("reachable").docs}`);
    equal(check("dead-ends").status, "fail");
    assert(check("dead-ends").docs.includes("places/dead-end"), `dead end named: ${check("dead-ends").docs}`);
    const counted = result.checks.filter((c) => c.status !== "na");
    equal(result.percent, Math.round((100 * counted.filter((c) => c.status === "pass").length) / counted.length));
  });

  test("health: a game with only its game card has no percentage yet", () => {
    const result = health(examine(build(0)));
    equal(result.percent, null);
    equal(result.checks.find((c) => c.id === "lore").status, "na");
  });

  test("badges: each milestone, earned once", async () => {
    const profile = emptyProfile();
    const facts = examine(build(8));
    const earned = badges.newlyEarned(facts, profile);
    for (const id of ["first-place", "first-string", "locked-door"]) assert(earned.includes(id), `${id} earned`);
    for (const id of ["secret-place", "three-endings", "never-forget", "lore-keeper"]) assert(!earned.includes(id), `${id} not earned`);
    for (const id of earned) profile.badges[id] = { game: "The Last Lamp", date: "2026-12-27" };
    equal(badges.newlyEarned(facts, profile), [], "not again once stored");
    equal(badges.newlyEarned(examine(build(0)), profile), [], "kept after the files stop meeting it");
    const example = badges.newlyEarned(examine(await Fixtures.game()), emptyProfile());
    for (const id of ["first-branch", "secret-place", "roll-of-dice", "never-forget", "clean-desk"]) assert(example.includes(id), `game-example earns ${id}: ${example}`);
  });

  test("suggestions: health gaps first, at most three, hidden until their facts change", () => {
    const files = build(8);
    files.push({ path: "stats/courage.md", text: doc("type: stat\nstep: 1") });
    files.push({ path: "places/attic.md", text: doc("type: location", "Dust.") });
    const facts = examine(files);
    const profile = emptyProfile();
    const list = quests.suggest(facts, profile);
    assert(list.length <= 3, "at most three");
    equal(list[0].id, "s-unreachable-places/attic");
    assert(list.some((s) => s.id === "s-stat-never-stats/courage"), `courage suggested: ${list.map((s) => s.id)}`);
    const hidden = new Map([[list[0].id, list[0].fingerprint]]);
    assert(!quests.suggest(facts, profile, hidden).some((s) => s.id === list[0].id), "Not now hides it");
    const changed = examine([...files, { path: "places/cellar.md", text: doc("type: location") }]);
    assert(quests.suggest(changed, profile, hidden).some((s) => s.id === list[0].id), "it comes back when its facts change");
  });

  test("suggestions: none when nothing is missing and every tool is unlocked", async () => {
    const facts = examine(build(8));
    const profile = { ...emptyProfile(), unlocked: Editor.workshop.tools.all() };
    equal(quests.suggest(facts, profile).map((s) => s.id), []);
    assert(profiles, "profile module loaded");
  });
  test("the dice quest: a check that rolls dice is a roll, and teaching quest t-dice is done by it", () => {
    const files = [...build(STEPS.length - 1)];
    const before = examine(files);
    equal(before.rolls, [], "no dice in a condition yet");
    assert(!quests.get("t-dice").done(before), "not done yet");
    const square = files.find((f) => f.path === "places/square.md");
    square.text = doc("type: location\nadjacent: lane\nactions:\n  - label: Take the candle\n    if: warmth + 5 < 1d12 - 1\n    do:\n      - gain: candle", "Wet cobbles.");
    equal(examine(files).rolls, [], "dice in an action's own condition do not count: the engine refuses them there");
    square.text = doc("type: location\nadjacent: lane\nactions:\n  - label: Take the candle\n    do:\n      - if: warmth + 5 < 1d12 - 1\n        then:\n          - gain: candle\n        else:\n          - say: It slips from your cold fingers.", "Wet cobbles.");
    const after = examine(files);
    equal(after.problems, 0, "no problem: dice in a result");
    equal(after.rolls, ["places/square"]);
    assert(quests.get("t-dice").done(after), "t-dice is done");
    assert(Editor.workshop.tools.list.some((tool) => tool.id === "dice" && tool.quest === "t-dice"), "the dice tool is taught by t-dice");
    assert(badges.newlyEarned(after, emptyProfile()).includes("roll-of-dice"), "the dice badge");
  });

  test("milestone ladders: places, actions, lore and decisions counted, each step earned once", () => {
    const files = [...build(STEPS.length - 1)];
    const facts = examine(files);
    equal(facts.reachable.length, 4, "square, lane, watchman, gate");
    equal(facts.actionCount, 5, "every action in every card");
    equal(facts.decisionCount, 0, "no if/then/else yet");
    assert(facts.wordCount >= 20, `words counted: ${facts.wordCount}`);
    const ids = badges.list.map((b) => b.id);
    equal(new Set(ids).size, ids.length, "every badge id is different");
    for (const [ladder, steps] of [["places", 13], ["actions", 13], ["lore", 13], ["decisions", 8]]) {
      equal(badges.ladders.find((l) => l.id === ladder).steps.map((s) => s.at).length, steps, `${ladder} has ${steps} steps`);
    }
    equal(badges.get("places-1000").name, "Map maker: 1,000 reachable places");

    /* Ten lore entries, ten more places, ten branches. */
    for (let i = 0; i < 10; i++) files.push({ path: `lore/note${i}.md`, text: doc("type: lore", `Note ${i}.`) });
    const rooms = Array.from({ length: 10 }, (_, i) => `room${i}`);
    for (const room of rooms) files.push({ path: `places/${room}.md`, text: doc("type: location", "A room.") });
    const branch = "      - if: warmth > 1\n        then:\n          - stats: { warmth: 1 }\n        else:\n          - stats: { warmth: -1 }";
    const square = files.find((f) => f.path === "places/square.md");
    square.text = doc(`type: location\nadjacent: [lane, ${rooms.join(", ")}]\nactions:\n  - label: Take the candle\n    do:\n      - gain: candle\n${Array(10).fill(branch).join("\n")}`, "Wet cobbles.");
    const more = examine(files);
    equal(more.decisionCount, 10, "ten branches");
    const earned = badges.newlyEarned(more, emptyProfile());
    for (const id of ["places-10", "lore-10", "decisions-10"]) assert(earned.includes(id), `${id} earned`);
    for (const id of ["places-25", "lore-25", "actions-10", "decisions-25"]) assert(!earned.includes(id), `${id} not yet`);
  });

  test("of several steps of one ladder earned at once, only the highest is celebrated", () => {
    equal(badges.worthCelebrating(["places-10", "places-25", "places-50", "lore-10", "first-place"]), ["places-50", "lore-10", "first-place"]);
  });

  test("t-branch teaches \"Only if… otherwise\": suggested while its tool is locked, even when dice are already unlocked", () => {
    const files = [...build(STEPS.length - 1)];
    const facts = examine(files);
    const profile = { ...emptyProfile(), unlocked: Editor.workshop.tools.all().filter((id) => id !== "branch") };
    const ids = quests.suggest(facts, profile).map((q) => q.id);
    assert(ids.includes("t-branch"), `t-branch suggested: ${ids}`);
    assert(Editor.workshop.tools.list.some((tool) => tool.id === "branch" && tool.quest === "t-branch"), "the branch tool is taught by t-branch");
    const square = files.find((f) => f.path === "places/square.md");
    square.text = doc("type: location\nadjacent: lane\nactions:\n  - label: Take the candle\n    do:\n      - if: has(candle)\n        then:\n          - say: You already have one.\n        else:\n          - gain: candle", "Wet cobbles.");
    assert(quests.get("t-branch").done(examine(files)), "done by a branch");
  });

})();
