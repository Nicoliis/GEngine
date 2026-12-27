/* The board as data: every document is one card, the strings follow the index of references, and the layout is
   the same for the same files and stable when one card is added (spec FR-005–FR-007, research R3). */
(() => {
  group("Workshop: the board's cards, strings and layout");

  const { board } = Editor.workshop;
  const setup = (files) => {
    const library = Fixtures.library(files);
    Editor.refs.build(library);
    const docs = new Map(files.map(({ path, text }) => [path, Editor.readDocument(text)]));
    return { docs, library, ...board.model(docs, Editor.refs, library) };
  };

  test("game-example: every document is exactly one card, with its kind", async () => {
    const files = await Fixtures.game();
    const { cards } = setup(files);
    const documents = cards.filter((card) => card.path);
    equal(documents.map((card) => card.path).sort(), files.map((file) => file.path).sort());
    const kind = (path) => cards.find((card) => card.path === path)?.kind;
    equal([kind("game.md"), kind("places/gate.md"), kind("scenes/arrival.md"), kind("items/bread.md"), kind("stats/food.md"), kind("lore/old-song.md"), kind("lists/greetings.md"), kind("woods/index.md"), kind("origins/smith.md")],
      ["game", "place", "scene", "item", "stat", "lore", "list", "section", "page"]);
    assert(cards.find((card) => card.path === "items/bread.md").excerpt.startsWith("A round loaf"), "excerpt from the text");
  });

  test("game-example: strings follow the index of references, plus choices and draws", async () => {
    const { strings } = setup(await Fixtures.game());
    const has = (from, to, kind) => strings.some((s) => s.from === from && s.to === to && s.kind === kind);
    assert(has("game.md", "scenes/arrival.md", "start"), "where play starts");
    assert(strings.some((s) => s.kind === "both" && [s.from, s.to].sort().join() === ["places/market.md", "places/village.md"].join()), "village and market, both ways");
    assert(has("places/road.md", "places/gate.md", "oneway"), "road to gate, one way");
    assert(has("woods/index.md", "woods/clearing.md", "entrance"), "the woods' entrance");
    assert(has("scenes/arrival.md", "bag:origins", "choices"), "arrival offers the origins");
    assert(has("places/road.md", "bag:events", "draw"), "road draws from events");
    const kinds = new Set(strings.map((s) => s.kind));
    for (const kind of kinds) assert(["both", "oneway", "entrance", "start", "joined", "choices", "draw"].includes(kind), `known kind ${kind}`);
    const ids = new Set(setup(await Fixtures.game()).cards.map((card) => card.id));
    assert(strings.every((s) => ids.has(s.from) && ids.has(s.to)), "every string joins two cards");
  });

  test("the same files give the same layout; the game card is first and play starts below it", async () => {
    const { cards, strings } = setup(await Fixtures.game());
    const one = board.layout(cards, strings), two = board.layout(cards, strings);
    equal([...one], [...two]);
    equal(one.get("game.md"), { band: "story", row: 0, col: 0 });
    equal(one.get("scenes/arrival.md").row, 1);
    equal(one.size, cards.length, "every card placed");
    equal(one.get("items/bread.md").band, "drawers");
    equal(one.get("stats/food.md").band, "drawers");
  });

  test("adding a card moves only the cards after it in its own row or column", async () => {
    const files = await Fixtures.game();
    const before = setup(files);
    const was = board.layout(before.cards, before.strings);
    for (const extra of [{ path: "items/apple.md", text: "---\ntype: item\n---\nAn apple.\n" }, { path: "places/attic.md", text: "---\ntype: location\n---\nDust.\n" }]) {
      const after = setup([...files, extra]);
      const now = board.layout(after.cards, after.strings);
      const added = now.get(extra.path);
      for (const [id, pos] of was) {
        const moved = JSON.stringify(now.get(id)) !== JSON.stringify(pos);
        if (!moved) continue;
        const sameLine = pos.band === added.band && (pos.band === "drawers" ? pos.col === added.col && pos.row >= added.row : pos.row === added.row && pos.col >= added.col);
        assert(sameLine, `${id} moved from ${JSON.stringify(pos)} to ${JSON.stringify(now.get(id))} after adding ${extra.path}`);
      }
    }
  });

  test("places the strings do not reach sit in their own row", async () => {
    const { cards, strings } = setup(await Fixtures.broken());
    const positions = board.layout(cards, strings);
    equal(positions.get("places/island.md")?.band, "unreached");
  });

  test("layout and facts of a 200-document game take under 50 ms", () => {
    const files = [{ path: "game.md", text: "---\ntitle: Big\nstart: p0\n---\nBig.\n" }];
    for (let i = 0; i < 150; i++) files.push({ path: `places/p${i}.md`, text: `---\ntype: location\nadjacent: p${(i + 1) % 150}\n---\nPlace ${i}.\n` });
    for (let i = 0; i < 49; i++) files.push({ path: `items/i${i}.md`, text: "---\ntype: item\n---\nA thing.\n" });
    const { cards, strings, library } = setup(files);
    const started = performance.now();
    board.layout(cards, strings);
    Editor.workshop.facts(Editor.refs, library, []);
    const took = performance.now() - started;
    console.log(`layout + facts at ${files.length} documents: ${took.toFixed(1)} ms`);
    assert(took < 50, `took ${took.toFixed(1)} ms`);
  });
})();
