/* Effect and condition lines: a fixed, lossless mapping to what the engine reads (contracts/lines.md). */
group("Editor: lines");

const L = () => Editor.lines;
const plain = (lines) => lines.map(({ source, ...rest }) => rest);
const allValues = async () => {
  const library = Fixtures.library(await Fixtures.game());
  const effects = [], conditions = [];
  for (const doc of library.docs.values()) {
    for (const [key, value] of Object.entries(doc.meta)) if (Engine.schema.isEffects(key)) effects.push([`${doc.path} ${key}`, value]);
    for (const action of doc.meta.actions ?? []) if (action.do !== undefined) effects.push([`${doc.path} ${action.label}`, action.do]);
    Engine.walk(doc, { condition: ({ text, trail }) => conditions.push([`${doc.path} ${trail.join(".")}`, text]) });
  }
  return { effects, conditions };
};

test("every effect of game-example reads into lines and writes back as the very same value", async () => {
  const { effects } = await allValues();
  assert(effects.length > 10, "found effects");
  for (const [where, value] of effects) assert(L().toEffects(L().fromEffects(value), value) === value, where);
});

test("every condition of game-example that becomes lines writes back exactly", async () => {
  const { conditions } = await allValues();
  let expressed = 0;
  for (const [where, text] of conditions) {
    const lines = L().fromCondition(text);
    if (lines) { expressed++; equal(L().toCondition(lines), text, where); }
  }
  assert(expressed >= 6, `only ${expressed} conditions became lines`);
});

test("the mapping of research R4", () => {
  equal(plain(L().fromEffects([{ stats: { food: 5, nerve: -2 } }])), [
    { word: "add", stat: "food", amount: 5 }, { word: "take away", stat: "nerve", amount: 2 }]);
  equal(plain(L().fromEffects({ gain: "bread" })), [{ word: "give", item: "bread", amount: 1 }]);
  equal(plain(L().fromEffects({ gain: { bread: 2 } })), [{ word: "give", item: "bread", amount: 2 }]);
  equal(plain(L().fromEffects({ stats: { food: "-1d4" } })), [{ word: "take away", stat: "food", amount: "1d4" }]);
  equal(plain(L().fromCondition("flag(met-peddler) and coin >= 2")), [
    { word: "needs", what: "flag", flag: "met-peddler", not: false },
    { word: "needs", what: "stat", stat: "coin", compare: "at least", value: 2 }]);
});

test("new lines write the effects the engine expects", () => {
  const lines = [{ word: "add", stat: "food", amount: 5 }, { word: "take away", stat: "nerve", amount: 2 }, { word: "give", item: "bread", amount: 1 }, { word: "remember", flag: "lit" }];
  equal(L().toEffects(lines, undefined), [{ stats: { food: 5, nerve: -2 } }, { gain: "bread" }, { flag: "lit" }]);
  equal(L().toCondition([{ word: "needs", what: "item", item: "pass", amount: 1, not: false }, { word: "needs", what: "stat", stat: "coin", compare: "at most", value: 3 }]), "has(pass) and coin <= 3");
});

test("what lines cannot express is locked and written back untouched", () => {
  const branch = { if: "has(bread)", then: [{ say: "Yum" }] };
  const value = [branch, { go: "/drawfrom(events)" }, { stats: { food: 1 } }];
  const lines = L().fromEffects(value);
  equal(lines.map((line) => line.locked ?? false), [true, true, false]);
  lines[2].amount = 4;
  const written = L().toEffects(lines, value);
  assert(written[0] === branch, "the branch is the same object");
  equal(written, [branch, { go: "/drawfrom(events)" }, { stats: { food: 4 } }]);
});

test("a condition lines cannot express gives null", () => {
  equal(L().fromCondition("not flag(x) or coin > 1"), null);
  equal(L().fromCondition("food < 10"), null);
  equal(L().fromCondition(""), []);
});

group("Editor: the line editor (US5)");

const mount = (lines, options = {}) => {
  const host = document.getElementById("sandbox");
  const control = Editor.lines.control(lines, () => {}, { queue: () => {} }, options);
  host.replaceChildren(control);
  return control;
};
const chooseWord = (control, index, word) => {
  const select = control.querySelectorAll(".part.word")[index];
  select.value = word;
  select.dispatchEvent(new Event("change"));
};

test("row 10: the word give shows exactly an item part and a quantity of 1", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const lines = [{ word: "add", stat: "", amount: 1 }];
  const control = mount(lines);
  chooseWord(control, 0, "give");
  equal(Object.keys(lines[0]).sort(), ["amount", "item", "word"]);
  equal(lines[0].amount, 1);
  const parts = control.querySelectorAll(".line .line-parts > *");
  equal([...parts].map((node) => node.className.split(" ")[0] || node.tagName.toLowerCase()), ["part", "picker", "amount-part", "remove"]);
});

test("changing add Food 5 to set keeps Food and makes 5 the value", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const lines = [{ word: "add", stat: "food", amount: 5 }];
  chooseWord(mount(lines), 0, "set");
  equal(lines[0], { word: "set", stat: "food", value: 5 });
});

test("a line with an empty part is not complete, so the step does not move on", () => {
  equal(Editor.lines.complete([{ word: "give", item: "", amount: 1 }]), false);
  equal(Editor.lines.complete([{ word: "give", item: "bread", amount: 1 }]), true);
  equal(Editor.lines.complete([{ word: "add", stat: "food", amount: "1d4 +" }]), false, "an unreadable amount");
});

test("Tab goes from the word to the next part", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const control = mount([{ word: "add", stat: "food", amount: 5 }]);
  const focusable = [...control.querySelector(".line").querySelectorAll("select, input, button")];
  equal(focusable.slice(0, 3).map((node) => node.className.includes("word") ? "word" : node.getAttribute("aria-label")), ["word", "stat", "Less Amount"]);
});

test("in a flow, an empty part makes Next say so and stay", async () => {
  const page = await editorPage();
  try {
    page.doc.getElementById("new-item").click();
    pressButton(page, "🎒 Item"); pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("input"), "Empty"); pressButton(page, "Next");
    pressButton(page, "Next"); pressButton(page, "Next");
    pressButton(page, "+ add a line");
    pressButton(page, "Next");
    equal(flowScreen(page).querySelector(".step-problem").textContent, "Fill in every part.");
    equal(question(page), "What happens when it is used?");
  } finally { page.remove(); }
});
