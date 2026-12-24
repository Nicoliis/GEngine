/* game-example loads with no problems, and many seeded random runs play without failures or dead ends. */
group("Games: game-example");

test("loads with no problems", async () => {
  const library = Fixtures.library(await Fixtures.game());
  Engine.check(library);
  equal(Engine.problems.list, [], "problems");
  equal(library.docs.size, 23, "documents");
});

test("200 seeded random runs: no failure, no dead end, no problem during play, hunger can end a run", async () => {
  const library = Fixtures.library(await Fixtures.game());
  Engine.check(library);
  const endings = {};
  for (let seed = 0; seed < 200; seed++) {
    const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, "seed" + seed);
    run.begin();
    let rng = seed * 7919 + 1;
    for (let move = 0; move < 400 && !run.state.ended; move++) {
      const options = run.options().filter((option) => option.enabled);
      const items = Object.keys(run.state.items).filter((key) => run.canUse(key));
      assert(options.length + items.length > 0, `seed ${seed}: dead end at ${run.here()}`);
      rng = (rng * 1103515245 + 12345) % 2147483648;
      const pick = rng % (options.length + items.length);
      if (pick < options.length) run.take(options[pick].n); else run.use(items[pick - options.length]);
    }
    const title = run.state.ended?.title ?? "(still playing)";
    endings[title] = (endings[title] ?? 0) + 1;
  }
  equal(Engine.problems.list, [], "problems found while playing");
  assert(endings["Too hungry to go on"] > 0, `nobody went hungry: ${JSON.stringify(endings)}`);
});

/* The errand can be won: smith, buy a pass from the peddler, ask at the market, light the lantern, read, finish.
   Meeting the peddler is luck, so the route is tried on several seeds and must succeed on at least one. */
test("a scripted route finishes the errand", async () => {
  const library = Fixtures.library(await Fixtures.game());
  const attempt = (seed) => {
    const run = Engine.Run.create(library, { runs: 0, unlocks: {} }, seed);
    run.begin();
    const take = (label) => {
      const option = run.options().find((o) => o.enabled && o.label === label);
      if (!option) throw new Error(`"${label}" is not offered at ${run.here()} (turn ${run.state.turn}, ended: ${run.state.ended?.title ?? "no"})`);
      run.take(option.n);
    };
    take("The smith's child");
    take("Road");
    for (let tries = 0; tries < 50 && !run.state.items["items/pass"] && !run.state.ended; tries++) {
      take("Travel on");
      if (run.here() === "events/peddler") take("Buy a pass");
      else if (!run.state.ended) take(run.options().find((o) => o.enabled).label);
    }
    for (const label of ["Village", "Market", "Ask after the peddler", "Village", "Road", "Gate", "Clearing"]) take(label);
    if (!run.use("items/lantern")) throw new Error("could not light the lantern");
    take("Read the old marker");
    take("Finish the errand");
    return run.state.ended?.title;
  };
  const outcomes = [];
  for (let seed = 0; seed < 20; seed++) {
    try { outcomes.push(attempt("route" + seed)); } catch (error) { outcomes.push(error.message); }
    if (outcomes.at(-1) === "The lamp is lit") break;
  }
  equal(outcomes.at(-1), "The lamp is lit", `no seed finished the errand: ${outcomes.join(" | ")}`);
  equal(Engine.problems.list, [], "problems");
});

/* The player page itself, as the editor's play test opens it: it loads, opens game-example and starts a run. */
test("the player page plays game-example", async () => {
  const frame = document.createElement("iframe");
  frame.src = "../index.html";
  frame.style.cssText = "width: 1200px; height: 800px; position: absolute; left: -9999px;";
  document.body.append(frame);
  try {
    await new Promise((done) => frame.addEventListener("load", done, { once: true }));
    const game = frame.contentWindow;
    const memory = new Map();
    Object.assign(game.Engine.store, {
      get: async (key) => memory.get(key), set: async (key, value) => void memory.set(key, JSON.parse(JSON.stringify(value))),
      remove: async (key) => void memory.delete(key), keys: async () => [...memory.keys()],
    });
    for (let i = 0; i < 100 && !game.document.querySelector('[data-element="loader"] h1'); i++) await new Promise((r) => setTimeout(r, 50));
    await game.Engine.do.openFolder((await Fixtures.game()).map(({ path, text }) => ({ name: path, text: async () => text })));
    await game.Engine.do.newRun();
    const page = game.document.body.textContent;
    assert(page.includes("the elder hands you a flint"), "the opening scene is shown");
    assert(page.includes("The smith's child"), "the first choice is offered");
    equal(game.Engine.problems.list, [], "problems");
  } finally { frame.remove(); }
});

test("game-example/compress.zip holds exactly the documents of game-example/files", async () => {
  const folder = await Fixtures.game();
  const zipped = (await Fixtures.gameZip()).map(({ path, text }) => ({ path: path.replace(/^files\//, ""), text }));
  equal(zipped.map((file) => file.path).sort(), folder.map((file) => file.path).sort(), "the same documents");
  for (const { path, text } of folder) equal(zipped.find((file) => file.path === path)?.text, text, path);
});
