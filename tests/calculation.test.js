/* The calculation tree: amounts read through the engine and written back only when changed (spec 003 SC-008). */
group("Editor: calculation trees");

const K = () => Editor.calculation;

test("amounts read and write back identically", () => {
  for (const text of ["turn() % 2", "caravan.meals - 5", "1d20 + might", "-2", "coin * 2 + 1", "(coin + 1) * 2"]) {
    const tree = K().read(text, { dice: true });
    assert(tree.t !== "text", `${text}: ${tree.reason ?? ""}`);
    equal(K().write(tree, text), text, text);
    equal(K().write(structuredClone(tree)), text, `${text} written fresh`);
  }
});

test("the engine computes what the tree computes, for 100 generated calculations", () => {
  let seed = 11;
  const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ops = ["+", "-", "*", "/", "%"];
  const make = (depth) => {
    const items = [];
    const op = ops[Math.floor(rng() * ops.length)];
    for (let i = 0; i < 2 + Math.floor(rng() * 2); i++)
      items.push(depth > 0 && rng() < 0.35 ? make(depth - 1) : rng() < 0.5 ? { t: "number", value: 1 + Math.floor(rng() * 9) } : { t: "stat", name: ["coin", "food", "nerve"][Math.floor(rng() * 3)] });
    return { t: "group", op, items };
  };
  const values = { coin: 3, food: 7, nerve: 2 };
  const scope = { lookup: ([name]) => values[name], call: () => 0, same: (a, b) => a === b, dice: () => 0 };
  for (let i = 0; i < 100; i++) {
    const tree = make(2);
    const text = K().write(tree);
    const engine = Engine.evaluate(text, scope);
    const mine = K().evaluate(tree, (value) => (value.t === "number" ? value.value : values[value.name]));
    assert(Math.abs(engine - mine) < 1e-9, `${text}: engine ${engine}, tree ${mine}`);
  }
});

test("functions the screens do not offer stay text with a reason", () => {
  const tree = K().read("min(coin, 3)");
  equal(tree.t, "text");
  assert(tree.reason.includes("min"), tree.reason);
});
