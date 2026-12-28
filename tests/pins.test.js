/* Pins (specs/004-workshop-mode/contracts/pins.md): nothing is lost, everything on a card is a pin or an Advanced
   pin, a pin changes only its own key, and only simple conditions are shown as pins. */
(() => {
  group("Workshop: pins");

  const { pins, board } = Editor.workshop;
  const load = async () => {
    const files = await Fixtures.game();
    const library = Fixtures.library(files);
    Editor.refs.build(library);
    return { files, library, docs: new Map(files.map(({ path, text }) => [path, Editor.readDocument(text)])) };
  };
  const kindOf = (path, doc) => board.kindOf(path, doc);
  const parts = (instance) => instance.parts.filter((part) => part.blank);

  test("no loss: reading every document's pins changes nothing, byte for byte", async () => {
    const { files, docs } = await load();
    for (const { path, text } of files) {
      const doc = docs.get(path);
      const before = JSON.stringify(doc.meta);
      pins.of(doc, kindOf(path, doc), {});
      equal(JSON.stringify(doc.meta), before, `${path} meta`);
      equal(Editor.writeDocument(doc), Editor.writeDocument(Editor.readDocument(text)), path);
    }
  });

  test("coverage: every key but name and type is a pin or an Advanced pin, every list entry too", async () => {
    const { docs } = await load();
    for (const [path, doc] of docs) {
      const instances = pins.of(doc, kindOf(path, doc), {});
      const covered = new Set();
      for (const instance of instances) {
        if (instance.advanced) covered.add(instance.index === undefined ? Engine.norm(instance.key) : `${Engine.norm(instance.key)}#${instance.index}`);
        for (const claim of instance.claims) covered.add(claim.index === undefined ? Engine.norm(claim.key) : `${Engine.norm(claim.key)}#${claim.index}`);
      }
      for (const [key, value] of Object.entries(doc.meta)) {
        if (["name", "type"].includes(Engine.norm(key))) continue;
        const list = (Engine.norm(key) === "actions" || Engine.schema.isEffects(key)) && Array.isArray(value);
        if (covered.has(Engine.norm(key))) continue;
        if (list) value.forEach((_, i) => assert(covered.has(`${Engine.norm(key)}#${i}`), `${path}: ${key}[${i}] is not on the card`));
        else assert(false, `${path}: ${key} is not on the card`);
      }
    }
  });

  test("what pins cannot show becomes Advanced, and survives other edits unchanged", async () => {
    const { docs } = await load();
    const clearing = docs.get("woods/clearing.md");
    const before = JSON.stringify(clearing.meta.actions[0]);
    const instances = pins.of(clearing, "place", {});
    assert(instances.some((i) => i.advanced && i.key === "actions" && i.index === 0), "the branch inside a branch is Advanced");
    const market = docs.get("places/market.md");
    const shown = pins.of(market, "place", {});
    assert(shown.some((i) => i.advanced && i.index === 2), "\"Go home\" (a name decided during play) is Advanced");
    const road = docs.get("places/road.md");
    assert(pins.of(road, "place", {}).some((i) => i.advanced && i.key === "actions"), "a draw is Advanced");
    /* Change another pin of the clearing: the branch stays exactly as written. */
    const leads = pins.of(clearing, "place", {}).find((i) => i.pin?.id === "leads-to");
    parts(leads)[0].set("market");
    equal(JSON.stringify(clearing.meta.actions[0]), before);
    equal(clearing.meta.adjacent, "market");
  });

  test("locality: a pin changes only its own key and keeps the author's spelling and order", async () => {
    const { docs } = await load();
    const bread = docs.get("items/bread.md");
    const keys = Object.keys(bread.meta);
    const used = pins.of(bread, "item", {}).find((i) => i.pin?.id === "when-used");
    const lines = parts(used)[0].lines;
    equal(lines.map((line) => [line.word, line.stat, line.amount]), [["add", "food", 3]]);
    parts(used)[0].set([{ ...lines[0], amount: 4 }]);
    equal(bread.meta["on-use"], [{ stats: { food: 4 } }]);
    equal(Object.keys(bread.meta), keys, "same keys, same order");
    equal(bread.meta["use-if"], "food < 10", "the other keys keep their values");

    const market = docs.get("places/market.md");
    const buy = pins.of(market, "place", {}).find((i) => i.pin?.id === "player-can");
    assert(buy.parts.some((part) => part.note), "\"blocked\" is shown as a note, and kept");
    parts(buy)[0].set("Buy a loaf");
    equal(market.meta.actions[0].label, "Buy a loaf");
    equal(market.meta.actions[0].blocked, "You have no coin.");
    equal(market.meta.actions[0].if, "coin >= 1");
  });

  test("adding pins: a path, an action that gives an item, a lock, a stat range", async () => {
    const { docs } = await load();
    const gate = docs.get("places/gate.md");
    const draft = pins.list().find((def) => def.id === "player-can").draft(gate, {});
    parts(draft)[0].set("Knock");
    parts(draft)[2].set([{ word: "give", item: "pass", amount: 1 }, { word: "leave" }]);
    equal(gate.meta.actions, [{ label: "Knock", do: [{ gain: "pass" }, { return: true }] }]);

    const village = docs.get("places/village.md");
    const path = pins.list().find((def) => def.id === "one-way").draft(village, {});
    parts(path)[0].set("gate");
    equal(village.meta.exits, "gate");

    const road = docs.get("places/road.md");
    const lock = pins.list().find((def) => def.id === "locked-until").draft(road, {});
    parts(lock)[0].set({ t: "group", join: "and", not: false, items: [{ t: "check", kind: "carrying", item: "lantern", count: 1, not: false }] });
    parts(lock)[1].set("It is too dark.");
    equal([road.meta.access, road.meta.blocked], ["has(lantern)", "It is too dark."]);

    const nerve = docs.get("stats/nerve.md");
    const range = pins.of(nerve, "stat", {}).find((i) => i.pin?.id === "stat-range");
    parts(range)[0].set(2);
    equal(nerve.meta.start, 2);
  });

  test("simple conditions are pins; others are not", () => {
    const simple = (text) => pins.isSimple(Editor.condition.read(text));
    assert(simple("has(lantern) and coin >= 2 and flag(met) and knows(the-gate) and visited(road)"), "an and of simple checks");
    assert(simple("not flag(met)"), "a check that is not true");
    assert(simple("has(pass) or knows(the-gate)"), "or, one join for every check");
    assert(!simple("not (has(pass) and coin > 1)"), "a group that is not true");
    assert(!simple("min(coin, 3) > 1"), "a function");
    assert(!simple("at(market)"), "a check pins do not offer");
  });

  test("sums and dice rolls: \"nerve + 5 < 1d12 - 1\" is a pin, its sides are terms, and terms are written back", async () => {
    await load();
    const { termsOf, sideOf } = pins.helpers;
    const tree = Editor.condition.read("nerve + 5 < 1d12 - 1");
    assert(pins.isSimple(tree), "a comparison of sums is simple");
    const [check] = tree.items;
    equal(termsOf(check.left).map(({ sign, v }) => [sign, v.t, v.name ?? v.value]), [[1, "stat", "nerve"], [1, "number", 5]]);
    equal(termsOf(check.right).map(({ sign, v }) => [sign, v.t, v.sides ?? v.value]), [[1, "dice", 12], [-1, "number", 1]]);
    /* Since spec 006 a value read by name ("its price", "foe.strength") is a term too. */
    equal(termsOf(Editor.condition.read("a - (nerve + 2) > 1").items[0].left).map(({ sign, v }) => [sign, v.t, v.name ?? v.value]), [[1, "remembered", "a"], [-1, "stat", "nerve"], [-1, "number", 2]], "a value read by name is a term");
    equal(termsOf(Editor.condition.read("nerve * 2 > 3").items[0].left), null, "times is still not a sum");
    assert(!pins.isSimple(Editor.condition.read("nerve * 2 > 3")), "times is not a sum");
    for (const join of ["or", "xor", "nand", "nor"]) assert(pins.isSimple(Editor.condition.read(`has(bread) ${join} flag(met)`)), `${join} is a pin`);
    assert(!pins.isSimple(Editor.condition.read("has(bread) and flag(a) or flag(b)")), "mixed joins stay Advanced");
    assert(!pins.isSimple(Editor.condition.read("count(bread) > 1")), "count() is not offered");
    const built = { t: "check", kind: "compare", not: false, op: "<",
      left: sideOf([{ sign: 1, v: { t: "stat", name: "nerve" } }, { sign: 1, v: { t: "number", value: 5 } }]),
      right: sideOf([{ sign: 1, v: { t: "dice", count: 1, sides: 12 } }, { sign: -1, v: { t: "number", value: 1 } }]) };
    equal(Editor.condition.write({ t: "group", join: "and", not: false, items: [built] }), "nerve + 5 < 1d12 - 1");
    equal(sideOf([{ sign: 1, v: { t: "stat", name: "" } }]).t, "terms", "an unfinished side stays on the card");
    equal(sideOf([{ sign: 1, v: { t: "dice", count: 2, sides: 6 } }]), { t: "dice", count: 2, sides: 6 }, "one term is itself");
  });

  test("a branch result (\"only if … then … otherwise\") is a line on a card, and is written back as it was", async () => {
    await load();
    const { readResults, writeResults } = pins.helpers;
    const value = [{ stats: { coin: -1 } }, { if: "nerve + 5 < 1d12 - 1", then: [{ gain: "bread" }, { return: true }], else: [{ say: "No luck." }] }];
    const lines = readResults(value);
    equal(lines.map((l) => l.word), ["take away", "if"]);
    equal(lines[1].then.map((l) => l.word), ["give", "leave"]);
    equal(writeResults(lines, value), value, "unchanged lines keep the value");
    lines[1].else = [...lines[1].else, { word: "add", stat: "nerve", amount: 1 }];
    equal(writeResults(lines, value)[1].else, [{ say: "No luck." }, { stats: { nerve: 1 } }]);
    equal(readResults([{ if: "nerve * 2 > 3", then: [{ say: "x" }] }]), null, "a condition a card cannot show stays Advanced");
    equal(readResults([{ if: "nerve > 1", then: [{ if: "has(bread)", then: [{ say: "x" }] }] }]), null, "a branch inside a branch stays Advanced");
  });

  test("the gate's secret: hidden: not knows(the-gate) reads as \"Hidden until you know The gate\"", async () => {
    const { docs } = await load();
    const gate = docs.get("places/gate.md");
    const secret = pins.of(gate, "place", {}).find((i) => i.pin?.id === "secret-until");
    assert(secret, "a Hidden until pin");
    const tree = parts(secret)[0].tree;
    equal(tree.items.map((c) => [c.kind, c.lore, c.not]), [["knows", "the-gate", false]]);
    parts(secret)[0].set(tree);
    equal(gate.meta.hidden, "not knows(the-gate)", "kept as written when it means the same");
    parts(secret)[0].set({ ...tree, items: [...tree.items, { t: "check", kind: "flag", name: "met-peddler", not: false }] });
    equal(gate.meta.hidden, "not (knows(the-gate) and flag(met-peddler))");
  });

  test("+ Pin offers only pins that fit and whose tool is offered", async () => {
    const { docs } = await load();
    const gate = docs.get("places/gate.md");
    const offered = (tools) => pins.offer(gate, "place", new Set(tools)).map((def) => def.id);
    equal(offered(["paths"]), ["leads-to", "one-way"]);
    assert(!offered(["paths", "conditions"]).includes("locked-until"), "the gate already has a lock");
    assert(offered(["paths", "actions"]).includes("player-can"), "actions offered");
  });
})();
