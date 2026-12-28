/* Weighted tables in Workshop mode (specs/007-weighted-tables/contracts/tables.md): the Rows pin reads and writes rows
   as the engine reads them, the chances beside each weight are the engine's own, "Give one from" is a result line, a
   table is a source for Pull from…, the quest, and the pin at phone width. */
(() => {
  group("Workshop: weighted tables (spec 007)");

  const { pins, tables, lines } = { pins: Editor.workshop.pins, tables: Editor.workshop.tables, lines: Editor.lines };
  const doc = (text) => Editor.readDocument(text);
  const blank = (instance, kind) => instance.parts.find((part) => part.blank === kind);
  const chest = [
    { path: "game.md", text: "---\nstart: camp\n---\n" },
    { path: "camp.md", text: "---\ntype: location\n---\n" },
    { path: "items/coin.md", text: "---\ntype: item\n---\n" },
    { path: "items/sword.md", text: "---\ntype: item\n---\n" },
    { path: "items/ruby.md", text: "---\ntype: item\ntags: gem\n---\n" },
    { path: "items/opal.md", text: "---\ntype: item\ntags: gem\n---\n" },
    { path: "tables/chest.md", text: "---\ntype: table\nentries:\n  - pick: coin\n    weight: 10\n  - pick: sword\n    weight: 3\n  - tag: gem\n    weight: 2\n  - nothing: true\n    weight: 5\n---\n" },
  ];
  const chestText = chest.at(-1).text;

  test("chances: each row's weight over the total, a tag row shared by its carriers, and the words for them", () => {
    const library = Fixtures.library(chest);
    const shown = tables.chances(doc(chestText), "tables/chest.md", library);
    equal(shown.map((c) => Math.round(c.chance * 100)), [50, 15, 10, 25]);
    equal(shown[2].count, 2, "two cards share the gem row");
    equal(Math.round(shown[2].each * 100), 5);
    equal(tables.words(0.5), "about 50%");
    equal(tables.words(0.003), "under 1%");
    equal(tables.words(0), "none");
    /* The same numbers the run draws by (SC-002): the engine's leaves over the whole table. */
    const leaves = Engine.tableLeaves(library, library.tableBag(library.find("chest", null)));
    const total = leaves.reduce((sum, leaf) => sum + leaf.weight, 0);
    equal(Math.round(leaves.find((leaf) => leaf.doc?.key === "items/ruby").weight / total * 100), 5);
    const missing = tables.chances(doc("---\ntype: table\nentries:\n  - pick: coin\n  - pick: nowhere\n    weight: 3\n---\n"), "tables/x.md", library);
    equal(missing.map((c) => c.chance), [1, 0], "a row naming nothing that exists gives nothing, and counts for nothing");
  });

  test("Rows: a weight typed is a whole number ≥ 0; other text is refused; adding and removing keep the other rows as written", () => {
    const d = doc(chestText.replace("  - pick: sword\n    weight: 3\n", "  - Pick: sword\n    Weight: 3\n"));
    const library = Fixtures.library(chest);
    const ctx = { path: "tables/chest.md", library };
    const [rows] = pins.of(d, "table", ctx).filter((i) => i.pin?.id === "rows");
    assert(rows, "the Rows pin is on a table");
    equal(rows.claims, [{ key: "entries" }]);
    const part = blank(rows, "rows");
    equal(part.rows.map((r) => r.weight), [10, 3, 2, 5]);
    equal(part.hasNothing, true, "one nothing row only: + nothing is not offered again");
    equal(part.setWeight(0, "two"), false, "words are refused");
    equal(part.setWeight(0, "-1"), false, "below 0 is refused");
    equal(part.setWeight(0, "1.5"), false, "only whole numbers");
    equal(part.setWeight(0, " 4 "), true);
    equal(d.meta.entries[0], { pick: "coin", weight: 4 });
    equal(d.meta.entries[1], { Pick: "sword", Weight: 3 }, "an untouched row keeps its own spelling");
    const [again] = pins.of(d, "table", ctx).filter((i) => i.pin?.id === "rows");
    blank(again, "rows").remove(3);
    equal(d.meta.entries.length, 3);
    equal(d.meta.entries.some((row) => row.nothing), false);
    equal(Engine.tableRows(d).map((row) => row.weight), [4, 3, 2]);
  });

  test("Rows: a table whose rows the pin cannot show stays Advanced, and reading the pins rewrites nothing", () => {
    const odd = doc("---\ntype: table\nentries:\n  - sword\n  - pick: coin\n    weight: lots\n---\n");
    const all = pins.of(odd, "table", { path: "tables/odd.md" });
    equal(all.some((i) => i.pin?.id === "rows"), false);
    assert(all.some((i) => i.advanced && i.key === "entries"), "the rows stay an Advanced pin");
    const d = doc(chestText);
    pins.of(d, "table", { path: "tables/chest.md", library: Fixtures.library(chest) });
    equal(Editor.writeDocument(d), chestText, "nothing rewritten");
  });

  test("Give one from: gain: /drawfrom(chest) is a line, written back the same; other draws stay locked", () => {
    const read = lines.fromEffects([{ gain: "/drawfrom(chest)" }]);
    equal(read.map(({ word, table }) => ({ word, table })), [{ word: "give from", table: "chest" }]);
    const effects = [{ gain: "/drawfrom(chest)" }];
    equal(lines.toEffects(lines.fromEffects(effects), effects), effects, "unchanged is the same value");
    equal(lines.toEffects([{ word: "give from", table: "loot" }], undefined), [{ gain: "/drawfrom(loot)" }]);
    for (const value of ["/drawfrom(chest, 2)", "/drawuniquefrom(chest)", "/drawfrom(tag=gem)"]) equal(lines.fromEffects([{ gain: value }])[0].locked, true, `${value} stays locked`);
    equal(pins.helpers.WORD_TOOL["give from"], "tables", "offered once the Tables tool is unlocked");
  });

  test("Pull from… a table: written as a draw from it, read back as the same pin, its kinds from what the rows can give", () => {
    const { stored } = Editor.workshop;
    equal(stored.read("/drawfrom(chest)"), { how: "one", count: null, source: "chest", tags: [] });
    equal(stored.write({ how: "unique", count: null, source: "chest", tags: [] }), "/drawuniquefrom(chest)");
    const files = [{ path: "game.md", text: "---\nstart: camp\nloot: /drawuniquefrom(chest)\n---\n" }, ...chest.slice(1)];
    const library = Fixtures.library(files);
    const game = doc(files[0].text);
    assert(pins.of(game, "game", { path: "game.md", library }).some((i) => i.pin?.id === "pull" && i.claims.some((c) => c.key === "loot")), "the pull is a pin");
    const [loot] = stored.list(new Map(files.map(({ path, text }) => [path, doc(text)])), library);
    equal(loot.kinds, ["item"]);
    equal(loot.size, 4, "coin, sword and both gems");
  });

  test("a step that gives one from a table is a pin, not Advanced", () => {
    const camp = doc("---\ntype: location\nactions:\n  - label: Open the chest\n    do:\n      - gain: /drawfrom(chest)\n---\n");
    const all = pins.of(camp, "place", { path: "camp.md", library: Fixtures.library(chest) });
    equal(all.some((i) => i.advanced && i.key === "actions"), false, JSON.stringify(all.filter((i) => i.advanced).map((i) => i.key)));
  });

  test("the quest: not done on game-example; done once a table with different weights is pulled from or given from", async () => {
    const quest = Editor.workshop.quests.get("t-tables");
    const factsOf = (files) => {
      const library = Fixtures.library(files);
      Editor.refs.build(library);
      return Editor.workshop.facts(Editor.refs, library, []);
    };
    equal(quest.done(factsOf(await Fixtures.game())), false);
    equal(quest.done(factsOf(chest)), false, "a weighted table nothing uses");
    const given = factsOf([...chest.slice(0, 1), { path: "camp.md", text: "---\ntype: location\nactions:\n  - label: Open\n    do:\n      - gain: /drawfrom(chest)\n---\n" }, ...chest.slice(2)]);
    equal(given.tables, ["tables/chest"]);
    equal(given.weightedTables, ["tables/chest"]);
    equal(quest.done(given), true, "given from");
    const pulled = factsOf([{ path: "game.md", text: "---\nstart: camp\nloot: /drawfrom(chest)\n---\n" }, ...chest.slice(1)]);
    equal(quest.done(pulled), true, "pulled from");
    const even = factsOf([{ path: "game.md", text: "---\nstart: camp\nloot: /drawfrom(chest)\n---\n" }, ...chest.slice(1, -1),
      { path: "tables/chest.md", text: "---\ntype: table\nentries:\n  - pick: coin\n  - pick: sword\n---\n" }]);
    equal(quest.done(even), false, "every row weighs the same: nothing is rarer");
    equal(quest.unlocks, ["tables"]);
  });

  test("in the editor at 360 px: the Rows pin shows each weight with its chance beside it, 44 px controls, no sideways scroll", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const W = page.win.Editor.workshop;
      const app = page.win.Editor.app;
      W.profile.unlockAll(W.tools.all());
      equal(W.card.completeLine({ word: "give from" }), false, "a give-from line without its table is unfinished");
      equal(W.card.completeLine({ word: "give from", table: "loot" }), true);
      const items = [...app.documents()].filter(([, d]) => d.meta.type === "item").map(([path]) => W.board.keyOf(path).split("/").pop());
      assert(items.length >= 2, `game-example has items: ${items}`);
      app.documents().set("tables/loot.md", page.win.Editor.readDocument(`---\ntype: table\nentries:\n  - pick: ${items[0]}\n    weight: 3\n  - pick: ${items[1]}\n  - nothing: true\n---\n`));
      app.documents().get("game.md").meta.find = "/drawuniquefrom(loot)";
      page.win.Editor.changed();
      await wait(450);
      /* A pull shows only how it takes ("one, never twice"); a tap offers the others, and choosing one changes it. */
      W.flip("game.md");
      await wait(100);
      const how = page.doc.querySelector('#workshop .ws-pin[data-coach="pin:pull"] .ws-and');
      assert(how, "the pull's how is one word");
      {
        equal(page.doc.querySelectorAll('#workshop .ws-pin[data-coach="pin:pull"] .ws-choice-group').length, 0, "not every way side by side");
        const before = how.textContent.trim();
        how.click();
        await wait();
        const other = [...page.doc.querySelectorAll("#workshop .ws-menu [role=menuitem]")].find((b) => b.textContent.startsWith("all"));
        other.click();
        await wait(450);
        equal(page.doc.querySelector('#workshop .ws-pin[data-coach="pin:pull"] .ws-and').textContent.trim(), "all", `changed from ${before}`);
      }
      W.flip("tables/loot.md");
      await wait(100);
      const d = page.doc;
      const pin = d.querySelector('#workshop .ws-pin[data-coach="pin:rows"]');
      assert(pin, "the Rows pin is on the card");
      const chances = [...pin.querySelectorAll(".ws-chance")].map((node) => node.textContent.trim());
      equal(chances, ["about 60%", "about 20%", "about 20%"]);
      equal(pin.querySelectorAll(".ws-weight").length, 3, "a typed box per row, no − or +");
      equal([...pin.querySelectorAll("[data-add]")].map((b) => b.dataset.add), ["element", "tag", "table"], "one nothing row only");
      const box = pin.querySelector(".ws-weight");
      box.value = "8";
      box.dispatchEvent(new page.win.Event("change", { bubbles: true }));
      await wait(450);
      equal(app.documents().get("tables/loot.md").meta.entries[0].weight, 8);
      const fresh = d.querySelector('#workshop .ws-pin[data-coach="pin:rows"]');
      equal(fresh.querySelector(".ws-chance").textContent.trim(), "about 80%", "the chance follows the weight");
      equal(d.documentElement.scrollWidth <= 360, true, "no sideways scroll");
      const small = [...fresh.querySelectorAll(".ws-rows button, .ws-rows input")]
        .map((node) => [node, node.getBoundingClientRect()]).filter(([, b]) => b.width > 0 && (b.width < 44 || b.height < 44))
        .map(([node, b]) => `${node.className || node.tagName} "${(node.textContent || node.getAttribute("aria-label") || "").trim().slice(0, 20)}" ${Math.round(b.width)}×${Math.round(b.height)}`);
      equal(small, [], "every control is at least 44 × 44");
      /* Give one from a table that can also give a place: the blank says only items can be given. */
      const place = [...app.documents()].find(([, d]) => d.meta.type === "location")[0];
      const loot = app.documents().get("tables/loot.md");
      loot.meta.entries = [...loot.meta.entries, { pick: W.board.keyOf(place).split("/").pop(), weight: 1 }];
      page.win.Editor.changed();
      await wait(450);
      const tableBlank = page.win.Editor.ui.mount("workshop/table-blank", { value: "loot", set: () => {} });
      d.body.append(tableBlank);
      assert(/not an item/.test(tableBlank.querySelector(".ws-note")?.textContent ?? ""), `the warning: ${tableBlank.textContent}`);
      tableBlank.remove();
      equal(page.errors, []);
    } finally { page.remove(); }
  });
})();
