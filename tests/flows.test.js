/* Every quick flow, driven step by step without the page: what it writes loads with no new problems and
   plays as its summary says (spec FR-022, SC-005). */
group("Editor: quick flows");

/* Drives a flow: each visible step gets answers[step.id] (a value, or a function of what step.read gives). */
globalThis.driveFlow = async (type, answers, { name, files } = {}) => {
  files ??= await Fixtures.game();
  const docs = new Map(files.map(({ path, text }) => [path, Editor.readDocument(text)]));
  Editor.refs.build(Fixtures.library(files));
  const doc = Editor.readDocument("");
  const run = { mode: "create", type, name: name ?? null, folder: null, path: null, queue: [] };
  const ctx = { run, refs: Editor.refs, documents: () => docs, taken: (path) => docs.has(path), queue: (entry) => run.queue.push(entry), flowContext: {} };
  const flow = Editor.flows.get(type);
  if (type === "list") doc.asList = true; else if (["location", "scene", "item", "stat", "lore"].includes(type)) doc.meta.type = type;
  flow.defaults?.(doc, {}, run);
  for (const step of flow.steps) {
    if (step.id === "type" || (step.when && !step.when(doc, ctx))) continue;
    const given = answers[step.id];
    if (given === undefined && step.optional) continue;
    const read = step.read(doc, ctx);
    const answer = typeof given === "function" ? given(read) : given ?? read;
    const issue = step.check?.(answer, doc, ctx) ?? (step.complete && !step.complete(answer) ? "incomplete" : null);
    if (issue) throw new Error(`${type} ${step.id}: ${issue}`);
    step.write(doc, answer, ctx);
  }
  return { doc, run, docs, path: run.path, text: Editor.writeDocument(doc), files: [...files.filter((f) => f.path !== run.path), { path: run.path, text: Editor.writeDocument(doc) }] };
};

const tonic = () => driveFlow("item", {
  name: { name: "Tonic", folder: null },
  prose: "A green bottle that smells of mint.",
  kind: "consumable",
  "on-use": [{ word: "add", stat: "food", amount: 5 }, { word: "take away", stat: "nerve", amount: 2 }],
});

test("item: Tonic is written as the engine expects", async () => {
  const { doc, path } = await tonic();
  equal(path, "items/tonic.md");
  equal(doc.meta, { type: "item", kind: "consumable", "on-use": [{ stats: { food: 5, nerve: -2 } }] });
  equal(doc.body, "A green bottle that smells of mint.");
});

test("item: the game still has no problems, and using Tonic changes Food by +5 and Nerve by −2", async () => {
  const { files } = await tonic();
  const library = Fixtures.library(files);
  Engine.check(library);
  equal(Engine.problems.list, []);
  const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "tonic");
  run.begin();
  run.state.stats["stats/food"] = 3;
  run.state.stats["stats/nerve"] = 4;
  run.changeItem("items/tonic", 1);
  assert(run.use("items/tonic"), "Tonic can be used");
  equal([run.stat("stats/food"), run.stat("stats/nerve")], [8, 2]);
});

test("item: its summary reads as the spec says", async () => {
  const { doc, path, files } = await tonic();
  Editor.refs.build(Fixtures.library(files));
  equal(Editor.summary.sentence(doc, path, "item"), "Tonic — consumable. When used: +5 Food, −2 Nerve.");
});

test("stat: a maximum below the start is pointed out", async () => {
  let failed = "";
  try { await driveFlow("stat", { name: { name: "Sanity" }, prose: "How sane you are.", limits: { start: 8, max: 3 } }); }
  catch (error) { failed = error.message; }
  assert(failed.includes("maximum is below the start"), failed);
});

group("Editor: quick flows for every type (US2)");

const playable = (files) => {
  const library = Fixtures.library(files);
  Engine.check(library);
  return { library, problems: [...Engine.problems.list] };
};

test("place: Mill connected to the village, with an action that needs a flag, takes a coin and gives bread", async () => {
  const action = { label: "Grind flour", if: "flag(met-peddler)", do: [{ stats: { coin: -1 } }, { gain: "bread" }] };
  const { doc, path, files } = await driveFlow("location", {
    name: { name: "Mill" }, prose: "Stones turn slowly.", connections: ["places/village"],
  });
  doc.meta.actions = [action]; /* the actions step appends what the action sub-flow builds */
  const all = [...files.filter((f) => f.path !== path), { path, text: Editor.writeDocument(doc) }];
  equal(path, "places/mill.md");
  equal(doc.meta.adjacent, "places/village");
  const { library, problems } = playable(all);
  equal(problems, []);
  const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "mill");
  run.begin();
  run.go("places/mill");
  run.state.flags.metpeddler = true;
  const option = run.options().find((o) => o.label === "Grind flour");
  assert(option?.enabled, "the action is offered");
  run.take(option.n);
  equal([run.stat("stats/coin"), run.state.items["items/bread"]], [1, 1]);
});

test("action: the flow writes label, condition and effects", async () => {
  const flow = Editor.flows.get("action");
  const doc = { meta: {}, body: "" };
  const ctx = { run: { mode: "sub" }, refs: Editor.refs, documents: () => new Map(), taken: () => false, queue: () => {}, flowContext: {} };
  const answers = { label: "Grind flour", if: [{ word: "needs", what: "flag", flag: "met-peddler", not: false }],
    do: [{ word: "take away", stat: "coin", amount: 1 }, { word: "give", item: "bread", amount: 1 }] };
  for (const step of flow.steps) step.write(doc, answers[step.id], ctx);
  equal(doc.meta, { label: "Grind flour", if: "flag(met-peddler)", do: [{ stats: { coin: -1 } }, { gain: "bread" }] });
});

test("scene: a whole folder, or documents picked one by one", async () => {
  const folder = await driveFlow("scene", { name: { name: "Who" }, prose: "Pick one.", offers: "choices", choices: { mode: "folder", folder: "origins" } });
  equal(folder.doc.meta.choices, "/all(origins)");
  equal(Editor.summary(folder.doc, folder.path, "scene").parts.find((p) => p.step === "choices").text, "Offers a choice of everything in origins");
  const picked = await driveFlow("scene", { name: { name: "Who2" }, prose: "Pick one.", offers: "choices", choices: { mode: "pick", names: ["origins/smith", "origins/scribe"] } });
  equal(picked.doc.meta.choices, ["origins/smith", "origins/scribe"]);
  const { library, problems } = playable(folder.files);
  equal(problems, []);
  const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "scene");
  run.begin(); run.go(folder.path.replace(/\.md$/, ""));
  assert(run.options().some((o) => o.label === "The smith's child"), "the scene offers its choices");
});

test("lore: taught at the market is learned on first entering it", async () => {
  const lore = await driveFlow("lore", { name: { name: "Bakers" }, prose: "Bread is life.", "taught-where": ["place:places/market.md"] });
  const extras = Editor.flows.get("lore").extra(lore.doc, lore.run);
  const files = [...lore.files];
  for (const { path, apply } of extras) {
    const at = files.findIndex((f) => f.path === path);
    const doc = Editor.readDocument(files[at].text);
    apply(doc);
    files[at] = { path, text: Editor.writeDocument(doc) };
  }
  const market = Editor.readDocument(files.find((f) => f.path === "places/market.md").text);
  equal(market.meta["on-first-enter"], [{ learn: "bakers" }]);
  const { library, problems } = playable(files);
  equal(problems, []);
  const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "lore");
  run.begin(); run.go("places/market");
  assert(run.state.known.includes("lore/bakers"), "learned on entering");
});

test("list, stat, game: written as the engine expects and used in play", async () => {
  const list = await driveFlow("list", { name: { name: "Weather" }, lines: ["Rain", "Fog", "Sun"] });
  equal(list.text, "- Rain\n- Fog\n- Sun\n");
  const stat = await driveFlow("stat", { name: { name: "Sanity" }, prose: "How sane you are.", limits: { start: 7, max: 10 }, display: "bar" });
  equal(stat.doc.meta, { type: "stat", step: 1, start: 7, max: 10 });
  const { library } = playable(stat.files);
  const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "stat");
  equal(run.state.stats["stats/sanity"], 7, "the stat is in the run with its start");
  const files = await Fixtures.game();
  const docs = new Map(files.map(({ path, text }) => [path, Editor.readDocument(text)]));
  const game = docs.get("game.md");
  const flow = Editor.flows.get("game");
  const ctx = { run: { mode: "fill", path: "game.md" }, refs: Editor.refs, documents: () => docs, taken: () => true, queue: () => {}, flowContext: {} };
  flow.steps.find((s) => s.id === "title").write(game, "A New Title", ctx);
  flow.steps.find((s) => s.id === "start").write(game, "places/village", ctx);
  equal([game.meta.title, game.meta.start], ["A New Title", "places/village"]);
  const run2 = Engine.Run.create(Fixtures.library([...files.filter((f) => f.path !== "game.md"), { path: "game.md", text: Editor.writeDocument(game) }]), { runs: 0, unlocks: {} }, "g");
  run2.begin();
  equal(run2.state.location, "places/village", "the game starts at the chosen place");
});
