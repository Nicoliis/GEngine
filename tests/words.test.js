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

test("condition trees: checks and group settings (spec 003)", async () => {
  await withGame();
  const C = Editor.condition, W = Editor.words;
  const a = C.read("coin >= 2").items[0], b = C.read("flag(met-peddler)").items[0], c = C.read("not knows(the-gate)").items[0];
  equal(W.conditionTree(C.group("and", [a, b])), "Coin is at least 2 and *met-peddler* is remembered");
  equal(W.conditionTree(C.group("and", [a, b, c])), "All of: Coin is at least 2; *met-peddler* is remembered; you do not know The gate");
  equal(W.conditionTree(C.group("or", [a, b, c])), "Any of: Coin is at least 2; *met-peddler* is remembered; you do not know The gate");
  equal(W.conditionTree(C.setting(C.group("or", [a, b]), "none")), "None of: Coin is at least 2; *met-peddler* is remembered");
  equal(W.conditionTree(C.setting(C.group("and", [a, b]), "notAll")), "Not all of: Coin is at least 2; *met-peddler* is remembered");
  equal(W.conditionTree(C.group("xor", [a, b])), "Exactly one of: Coin is at least 2, *met-peddler* is remembered");
  equal(W.conditionTree(C.group("nand", [a, b])), "Not both: Coin is at least 2 and *met-peddler* is remembered");
  equal(W.conditionTree(C.group("nor", [a, b])), "Neither Coin is at least 2 nor *met-peddler* is remembered");
  equal(W.conditionTree(C.group("and", [a, C.group("or", [b, c])])), "Coin is at least 2 and (*met-peddler* is remembered or you do not know The gate)");
  equal(W.conditionTree(C.group()), "Always");
  equal(W.condition("turn() > 3 and count(items/bread) >= 2"), "The turn number is more than 3 and how many Bread you carry is at least 2");
});

test("calculation trees", async () => {
  await withGame();
  const K = Editor.calculation, W = Editor.words;
  equal(W.calculationTree(K.read("turn() % 2")), "the turn number, remainder after dividing by 2");
  equal(W.calculationTree(K.read("coin * 2 + 1")), "Coin times 2 plus 1");
  equal(W.calculationTree(K.read("")), "Nothing yet");
});
