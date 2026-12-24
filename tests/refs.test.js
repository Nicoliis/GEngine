/* The index of references agrees with game-example (counted by hand in game-example.expect.json)
   and finds the deliberate mistakes in tests/broken/. */
group("Editor: index of references");

const expected = fetch("game-example.expect.json").then((response) => response.json());
const indexOf = async (files) => Editor.refs.build(Fixtures.library(files));
const sorted = (map) => Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
const counts = (found) => sorted(Object.fromEntries(Object.entries(found.uses).map(([how, list]) => [how, list.length])));

test("game-example: every entity, by kind", async () => {
  const refs = await indexOf(await Fixtures.game());
  for (const [kind, names] of Object.entries((await expected).entities)) {
    const listed = refs.entities(kind).filter((found) => !found.dynamic)
      .map((found) => (kind === "flag" || kind === "unlock" ? found.display : found.name)).sort();
    equal(listed, names, kind);
  }
});

test("game-example: uses counted by hand", async () => {
  const refs = await indexOf(await Fixtures.game());
  for (const [id, uses] of Object.entries((await expected).uses)) {
    const [kind, name] = id.split(":");
    const found = refs.entity(kind, name);
    assert(found, `${id} is missing`);
    equal(counts(found), sorted(uses), id);
  }
});

test("a use knows its document, its action and the view that edits it", async () => {
  const refs = await indexOf(await Fixtures.game());
  const [checked] = refs.entity("flag", "met-peddler").uses.checks;
  equal([checked.at.path, checked.at.label, checked.at.view], ["places/market.md", "Ask after the peddler", "actions"]);
  const prose = refs.entity("flag", "lamp-lit").uses.checks.find((ref) => ref.at.path === "woods/hollow.md");
  equal(prose.at.trail, ["body"]);
});

test("game-example: no flag is unpaired and every place is reachable", async () => {
  const refs = await indexOf(await Fixtures.game());
  for (const flag of refs.entities("flag")) equal(flag.warnings, [], flag.display);
  const reachable = [...refs.graph.nodes.values()].filter((node) => node.reachable && node.doc && node.kind !== "game").map((node) => node.id).sort();
  equal(reachable, (await expected).reachable);
  for (const place of refs.entities("place")) equal(place.warnings, [], place.name);
});

test("the market's way home is decided during play, not missing", async () => {
  const refs = await indexOf(await Fixtures.game());
  const home = refs.entities("place").find((found) => found.dynamic);
  equal(home?.name, "{{origin.home}}");
  const link = refs.graph.links.find((l) => l.from === "places/market" && l.dynamic);
  equal(link?.label, "Go home");
});

test("broken: unpaired flags, a step-less stat, twins, unread lore, an ungiven item, a lost place", async () => {
  const refs = await indexOf(await Fixtures.broken());
  const W = refs.WARNINGS;
  equal(refs.entity("flag", "ghost").warnings, [W.checkedNeverSet]);
  equal(refs.entity("flag", "lonely").warnings, [W.setNeverChecked]);
  equal(refs.entities("flag").filter((f) => Engine.norm(f.name) === "leg2a").length, 1, "Leg-2a and leg2a are one flag");
  equal(refs.entity("flag", "leg2a").warnings, []);
  equal(refs.entity("stat", "stats/stepless").warnings, [W.noStep]);
  equal(refs.entities("item").filter((i) => i.name.endsWith("twin")).map((i) => [i.name, i.warnings.includes(W.twin)]), [["one/twin", true], ["two/twin", true]]);
  assert(refs.entity("lore", "lore/unread").warnings.includes(W.neverTaught), "unread lore");
  assert(refs.entity("item", "items/unused").warnings.includes(W.neverGiven), "unused item");
  assert(refs.entity("place", "places/island").warnings.includes(W.unreachable), "island");
  assert(refs.entity("place", "places/dead-end").warnings.includes(W.deadEnd), "dead end");
  equal(refs.entity("place", "places/b").warnings, [], "b is fine");
});

/* Timed for real only in a normal browser at /tests/: headless.ps1 runs on a virtual clock, where this always passes. */
test("building the index of game-example takes under 50 ms", async () => {
  const library = Fixtures.library(await Fixtures.game());
  const started = performance.now();
  Editor.refs.build(library);
  const took = performance.now() - started;
  assert(took < 50, `took ${took.toFixed(1)} ms`);
});

test("a use outside an action says which list of steps or the prose it is in", async () => {
  const refs = await indexOf(await Fixtures.game());
  const labels = refs.entity("stat", "food").uses.adds.map((ref) => `${ref.at.path} — ${ref.at.label}`).sort();
  equal(labels, ["events/storm.md — Take shelter", "game.md — After every decision", "items/bread.md — When used"]);
  equal(refs.entity("flag", "lamp-lit").uses.checks.map((ref) => ref.at.label).sort(), ["Read the old marker", "in the prose"]);
});

group("Editor: the map graph (US4)");

const pickLink = ({ from, to, kind, label }) => ({ from, to, kind, ...(label ? { label } : {}) });
const matches = (link, want) => Object.entries(want).every(([key, value]) => link[key] === value);

test("links around the road and the village are the ones counted by hand", async () => {
  const refs = await indexOf(await Fixtures.game());
  for (const [id, wanted] of Object.entries((await expected).links)) {
    const links = refs.graph.around(id).links.filter((link) => !link.possible);
    for (const want of wanted) assert(links.some((link) => matches(link, want)), `${id}: missing ${JSON.stringify(want)} in ${JSON.stringify(links.map(pickLink))}`);
  }
});

test("a bag shows its possible destinations only when expanded", async () => {
  const refs = await indexOf(await Fixtures.game());
  equal(refs.graph.around("places/road").links.filter((l) => l.possible).length, 0);
  const open = refs.graph.around("places/road", new Set(["bag:events"]));
  equal(open.links.filter((l) => l.possible).map((l) => l.to).sort(), ["events/fox", "events/peddler", "events/storm"]);
  equal(refs.graph.nodes.get("bag:events#weather").members, ["events/storm"]);
});

test("a section leads in through its entrance, and a joined link shows from both ends", async () => {
  const refs = await indexOf(await Fixtures.game());
  assert(refs.graph.around("woods").links.some((l) => matches(l, { from: "woods", to: "woods/clearing", kind: "entrance" })), "entrance");
  assert(refs.graph.around("woods/hollow").links.some((l) => matches(l, { from: "places/village", to: "woods/hollow", kind: "joined" })), "joined");
});

test("the gate's link carries its access and hidden conditions", async () => {
  const refs = await indexOf(await Fixtures.game());
  const link = refs.graph.around("places/road").links.find((l) => l.to === "places/gate");
  equal(link.conditions.map((c) => [c.kind, c.text]), [["access", "has(pass)"], ["hidden", "not knows(the-gate)"]]);
});

test("more than 12 neighbours are grouped into +N more", async () => {
  const many = Array.from({ length: 15 }, (_, i) => `n${i + 1}`);
  const refs = Editor.refs.build(Fixtures.library([
    { path: "game.md", text: "---\nstart: n1\n---\n" },
    { path: "hub.md", text: `---\ntype: location\nadjacent: ${many.join(", ")}\n---\n` },
    ...many.map((name) => ({ path: `${name}.md`, text: "---\ntype: location\n---\n" })),
  ]));
  const around = refs.graph.around("hub");
  equal(around.nodes.length, 14, "the centre, 12 neighbours and the group");
  equal(around.more.display, "+3 more");
});

group("Editor: items, lore and unlocks (US5)");

const where_ = (found, how) => (found.uses[how] ?? []).map((ref) => ref.at.path.replace(/\.md$/, "")).sort();

test("bread: where it is given, taken and checked", async () => {
  const bread = (await indexOf(await Fixtures.game())).entity("item", "bread");
  equal(where_(bread, "gives"), ["origins/scribe", "places/market"]);
  equal(where_(bread, "takes"), ["events/fox"]);
  equal(where_(bread, "checks"), ["events/fox", "woods/clearing"]);
});

test("the gate's lore: taught, checked and linked", async () => {
  const lore = (await indexOf(await Fixtures.game())).entity("lore", "the-gate");
  equal(where_(lore, "teaches"), ["origins/scribe", "places/market"]);
  equal(where_(lore, "checks"), ["places/gate"]);
  equal(where_(lore, "links"), ["places/village"]);
});

test("lamplighter: unlocked in the clearing, checked by the scribe", async () => {
  const unlock = (await indexOf(await Fixtures.game())).entity("unlock", "lamplighter");
  equal(where_(unlock, "unlocks"), ["woods/clearing"]);
  equal(where_(unlock, "checks"), ["origins/scribe"]);
});

test("remembered values: kept with let or a scene's as, and checked in conditions (spec 003)", async () => {
  const refs = await indexOf([...await Fixtures.game(), { path: "pages/check-origin.md", text: "---\nchoose-if: origin = origins/smith\n---\nHello\n" }]);
  equal(refs.entities("value").map((found) => found.name).sort(), ["greeting", "origin"]);
  equal(counts(refs.entity("value", "origin")), { checks: 1, keeps: 1 });
  equal(counts(refs.entity("value", "greeting")), { checks: 1, keeps: 1 }, "kept on entering the village, read in its prose");
  equal(refs.entity("value", "origin").uses.keeps[0].at.trail, ["as"]);
});
