/* Plain words for conditions and effects. */
group("Editor: plain words");

const withGame = async () => Editor.refs.build(Fixtures.library(await Fixtures.game()));

test("the examples from the plan", async () => {
  await withGame();
  equal(Editor.words.condition("nerve >= 2 and not flag(lamp-lit)"), "Nerve is at least 2 and *lamp-lit* is not remembered");
  equal(Editor.words.effect("stats", { food: "-1d4" }), "Take away 1d4 from Food");
  equal(Editor.words.effect("flag", "lamp-lit"), "Remember: lamp-lit");
});

test("comparisons", async () => {
  await withGame();
  equal(Editor.words.condition("coin < 2"), "Coin is less than 2");
  equal(Editor.words.condition("coin <= 2"), "Coin is at most 2");
  equal(Editor.words.condition("coin > 2"), "Coin is more than 2");
  equal(Editor.words.condition("coin = 2"), "Coin is 2");
  equal(Editor.words.condition("coin != 2"), "Coin is not 2");
});

test("questions about the world", async () => {
  await withGame();
  equal(Editor.words.condition("has(items/bread, 3)"), "You do carry at least 3 Bread");
  equal(Editor.words.condition("not knows(the-gate)"), "You do not know The gate");
  equal(Editor.words.condition("visited(places/road)"), "You have been to Road");
  equal(Editor.words.condition("unlocked(lamplighter)"), "*lamplighter* was unlocked in an earlier run");
  equal(Editor.words.condition(""), "Always");
});

test("effects", async () => {
  await withGame();
  equal(Editor.words.effect("stats", { coin: -2, food: 3 }), "Take away 2 from Coin; Add 3 to Food");
  equal(Editor.words.effect("set", { nerve: 5 }), "Set Nerve to 5");
  equal(Editor.words.effect("gain", { "items/bread": 2 }), "Give 2 Bread");
  equal(Editor.words.effect("go", "/drawfrom(events)"), "Go to one drawn from events");
  equal(Editor.words.effect("go", "{{origin.home}}"), "Go to {{origin.home}} (decided during play)");
  equal(Editor.words.effect("return", true), "Leave the scene");
});

test("what cannot be read is shown as written", () => {
  equal(Editor.words.condition("coin >="), "coin >=");
});
