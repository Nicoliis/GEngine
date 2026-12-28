/* Tags, Pull from… and Values in Workshop mode (specs/006-workshop-pulls-and-tags/contracts/workshop-pins.md):
   pulls read and written as the engine reads them, pins that change only their own keys, values read by their own
   card, stored names offered only where they fit, and the two quests. */
(() => {
  group("Workshop: tags, pulls and values (spec 006)");

  const { pins, stored } = Editor.workshop;
  const doc = (text) => Editor.readDocument(text);
  const on = (d, kind, id, path = "") => pins.of(d, kind, { path }).filter((i) => i.pin?.id === id);
  const blank = (instance, kind) => instance.parts.find((part) => part.blank === kind);

  test("pulls: every form the pin builds is read back the same, and written as the engine reads it", () => {
    const forms = [
      ["/drawfrom(tag=foe)", { how: "one", count: null, source: null, tags: ["foe"] }],
      ["/drawuniquefrom(tag=foe, tag=night)", { how: "unique", count: null, source: null, tags: ["foe", "night"] }],
      ["/drawuniquefrom(enemies, tag=foe, 2)", { how: "some-unique", count: 2, source: "enemies", tags: ["foe"] }],
      ["/drawfrom(names, 3)", { how: "some", count: 3, source: "names", tags: [] }],
      ["/all(tag=foe)", { how: "all", count: null, source: null, tags: ["foe"] }],
      ["/drawfrom(enemies)", { how: "one", count: null, source: "enemies", tags: [] }],
    ];
    for (const [text, pull] of forms) {
      equal(stored.read(text), pull, text);
      equal(stored.write(pull), text, `${text} written back`);
      Engine.parseCommand(stored.write(pull));
    }
    for (const text of ["/drawfrom({{biome}}-names)", "/drawfrom(enemies, 1)", "/roll(2d6)", "/drawfrom(/all(x))", "plain words", "/all(enemies, 2)"]) equal(stored.read(text), null, `${text} stays Advanced`);
  });

  test("Pull from…: a pull in a header is a pin; renaming moves its key in place; another command stays Advanced", () => {
    const game = doc("---\ntitle: T\nfoe: /drawuniquefrom(tag=foe)\nmark: /drawfrom({{biome}}-names)\nstart: camp\n---\n");
    const [pull] = on(game, "game", "pull", "game.md");
    assert(pull, "the pull is a pin");
    equal(pull.claims, [{ key: "foe" }]);
    assert(pins.of(game, "game", { path: "game.md" }).some((i) => i.advanced && i.key === "mark"), "a draw the pin cannot show stays Advanced");
    blank(pull, "text").set("enemy");
    equal(Object.keys(game.meta), ["title", "enemy", "mark", "start"], "renamed in place");
    equal(game.meta.enemy, "/drawuniquefrom(tag=foe)", "the value kept as written");
    const [again] = on(game, "game", "pull", "game.md");
    equal(blank(again, "word").options.map((o) => o.label), ["one", "one, never twice", "some", "some, never twice", "all"], "one word, the others in its menu");
    equal(blank(again, "word").value, "unique");
    blank(again, "word").set("all");
    equal(game.meta.enemy, "/all(tag=foe)");
  });

  test("Tags: added and removed in the form the file uses; the last one removes the key; Night and night are one tag", () => {
    const listed = doc("---\ntype: item\ntags: [foe, night]\n---\n");
    const [tags] = on(listed, "item", "tags");
    blank(tags, "tags").remove(0);
    equal(listed.meta.tags, ["night"], "a list stays a list");
    const text = doc("---\ntype: item\ntags: foe, Night\n---\n");
    const [plain] = on(text, "item", "tags");
    blank(plain, "tags").remove(1);
    equal(text.meta.tags, "foe", "a comma text stays a comma text");
    blank(on(text, "item", "tags")[0], "tags").remove(0);
    equal("tags" in text.meta, false, "the last tag removed removes the key");
    const unchanged = "---\ntype: item\ntags: foe, night\n---\nA wolf.\n";
    const d = doc(unchanged);
    pins.of(d, "item", {});
    equal(Editor.writeDocument(d), unchanged, "reading the pins rewrites nothing");
  });

  test("Values: a card's own numbers and words are one pin; long texts and reserved keys are not values", () => {
    const shop = doc("---\ntype: location\nprice: 4\nmood: cheerful\nverse: |\n  a long\n  text\n---\n");
    const [values] = on(shop, "place", "values", "places/shop.md");
    equal(blank(values, "values").rows, [["price", 4], ["mood", "cheerful"]]);
    assert(pins.of(shop, "place", { path: "places/shop.md" }).some((i) => i.advanced && i.key === "verse"), "a long text stays Advanced");
    blank(values, "values").set("price", "5");
    equal(shop.meta.price, 5, "a typed number is a number");
    blank(values, "values").set("mood", "grim");
    equal(shop.meta.mood, "grim");
    equal(Object.keys(stored.ownValues("items/x.md", doc("---\ntype: item\nkind: tool\nuse-if: coin > 1\nweight: 2\n---\n"))), ["weight"], "keys the engine knows are never values");
  });

  test("a card's own value in its check and its result: shown as pins, not Advanced, and written back unchanged", () => {
    const text = "---\ntype: location\nprice: 4\nactions:\n  - label: Pay\n    if: coin >= price\n    do:\n      - stats: { coin: -price }\n---\n";
    const shop = doc(text);
    const all = pins.of(shop, "place", { path: "places/shop.md" });
    assert(!all.some((i) => i.advanced && i.key === "actions"), `the action is a pin: ${JSON.stringify(all.filter((i) => i.advanced).map((i) => i.key))}`);
    equal(Editor.writeDocument(shop), text, "nothing rewritten");
  });

  test("the whole game: stored names, kinds and values; offered only for their kind and only when they hold one", () => {
    const files = [
      { path: "game.md", text: "---\nstart: camp\nfoe: /drawuniquefrom(tag=foe)\nfoes: /all(tag=foe)\nmixed: /drawfrom(tag=night)\n---\n" },
      { path: "camp.md", text: "---\ntype: location\n---\n" },
      { path: "foes/wolf.md", text: "---\ntype: item\ntags: foe, night\nstrength: 3\n---\n" },
      { path: "foes/bear.md", text: "---\ntype: item\ntags: foe\nstrength: 5\nweapon: claws\n---\n" },
      { path: "night/owl.md", text: "---\ntype: location\ntags: night\n---\n" },
    ];
    const library = Fixtures.library(files);
    const docs = new Map(files.map(({ path, text }) => [path, doc(text)]));
    const list = stored.list(docs, library);
    const byName = Object.fromEntries(list.map((s) => [s.name, s]));
    equal(byName.foe.holds, "one");
    equal(byName.foe.kinds, ["item"]);
    equal(byName.foe.size, 2);
    equal(byName.foe.values, [{ name: "strength", number: true }], "only what every foe carries");
    equal(byName.foes.holds, "several");
    equal(byName.mixed.kinds.sort(), ["item", "place"]);
  });

  test("quests: neither is done on game-example; each is done once the files do what its steps say", async () => {
    const quest = (id) => Editor.workshop.quests.get(id);
    const factsOf = (files) => {
      const library = Fixtures.library(files);
      Editor.refs.build(library);
      return Editor.workshop.facts(Editor.refs, library, []);
    };
    const example = factsOf(await Fixtures.game());
    equal(quest("t-pulls").done(example), false);
    equal(quest("t-values").done(example), false);
    const pulled = factsOf([
      { path: "game.md", text: "---\nstart: camp\nfoe: /drawuniquefrom(tag=foe)\n---\n" },
      { path: "camp.md", text: "---\ntype: location\n---\nYou meet {{foe}}.\n" },
      { path: "foes/wolf.md", text: "---\ntags: foe\n---\n" },
      { path: "foes/bear.md", text: "---\ntags: foe\n---\n" },
    ]);
    equal(quest("t-pulls").done(pulled), true, "two tagged, pulled into a name, and the name used");
    const priced = factsOf([
      { path: "game.md", text: "---\nstart: shop\n---\n" },
      { path: "shop.md", text: "---\ntype: location\nprice: 4\nactions:\n  - label: Pay\n    if: coin >= price\n---\n" },
    ]);
    equal(quest("t-values").done(priced), true, "a value read by its own check");
    equal(quest("t-pulls").unlocks, ["tags-pulls"]);
    equal(quest("t-values").unlocks, ["values"]);
  });

  test("in the editor: a pulled name is offered for its kind, + Insert writes it, an unknown one says so, and the pins fit a phone", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const W = page.win.Editor.workshop;
      const docs = page.win.Editor.app.documents();
      W.profile.unlockAll(W.tools.all());
      docs.get("game.md").meta.spot = "/drawuniquefrom(places)";
      const market = docs.get("places/market.md");
      market.meta.tags = "busy";
      market.meta.price = 3;
      page.win.Editor.changed();
      await wait(450);
      W.flip("places/market.md");
      await wait(100);
      const d = page.doc;
      assert(d.querySelector('#workshop .ws-pin[data-coach="pin:tags"]'), "the Tags pin is on the card");
      assert(d.querySelector('#workshop .ws-pin[data-coach="pin:values"]'), "the Values pin is on the card");
      const offered = W.stored.forKind("place", "places/market.md").map((entry) => entry.write);
      assert(offered.includes("{{spot}}"), `a place pulled on the game card is offered for a place: ${offered}`);
      equal(W.stored.forKind("item", "places/market.md").map((entry) => entry.write).includes("{{spot}}"), false, "not for an item");
      d.querySelector("#workshop .ws-insert").click();
      await wait();
      [...d.querySelectorAll("#workshop .ws-menu [role=menuitem]")].find((b) => b.textContent.startsWith("spot")).click();
      await wait(100);
      assert(market.body.includes("{{spot}}"), `inserted: ${market.body}`);
      equal(page.doc.documentElement.scrollWidth <= 360, true, "no sideways scroll");
      const small = [...d.querySelectorAll('#workshop .ws-sheet .ws-tags button, #workshop .ws-sheet .ws-values button, #workshop .ws-sheet .ws-values input, #workshop .ws-sheet .ws-insert')]
        .map((node) => [node, node.getBoundingClientRect()]).filter(([, box]) => box.width > 0 && (box.width < 44 || box.height < 44))
        .map(([node, box]) => `${node.className || node.tagName} "${(node.textContent || node.getAttribute("aria-label") || "").trim().slice(0, 20)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
      /* The pin's own ✕ is shared by every pin and is part of the phone-width gap known before spec 006. */
      equal(small, [], "every new control is at least 44 × 44");
      market.meta.actions = [{ label: "Go on", do: [{ go: "{{nowhere}}" }] }];
      page.win.Editor.changed();
      await wait(450);
      assert(W.state.facts.unknownRefs.some((p) => p.message.includes("{{nowhere}}")), "the health counts an unknown pulled name");
      equal(page.errors, []);
    } finally { page.remove(); }
  });
})();

(() => {
  group("Workshop: a skipped quest belongs to the game open now");

  test("Skip moves the note on in this game; another game (or the same one opened again) offers the quest again", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      page.win.confirm = () => true;
      const note = () => page.doc.querySelector("#workshop .ws-note").textContent;
      await page.win.Editor.app.newGame({ workshop: true });
      await wait(450);
      assert(note().includes("Quest 1 of"), `quest 1 first: ${note()}`);
      [...page.doc.querySelectorAll("#workshop .ws-note button")].find((b) => b.textContent === "Skip, I know this").click();
      await wait();
      assert(note().includes("Quest 2 of"), `skipped: quest 2 now: ${note()}`);
      assert(page.win.Editor.workshop.profile.get().skipped.includes("q1-first-page"), "the profile still counts it for the rank");
      await page.win.Editor.app.newGame({ workshop: true });
      await wait(450);
      assert(note().includes("Quest 1 of"), `a new game offers quest 1 again: ${note()}`);
      equal(page.errors, []);
    } finally { page.remove(); }
  });
})();
