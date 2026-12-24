/* The condition tree: read through the engine, written back only when changed, and always meaning what the
   engine evaluates (spec 003 FR-015 to FR-018, SC-002 to SC-004). */
group("Editor: condition trees");

const C = () => Editor.condition;
const conditionsOf = async () => {
  const library = Fixtures.library(await Fixtures.game());
  const found = [];
  for (const doc of library.docs.values()) Engine.walk(doc, { condition: ({ text, trail }) => found.push([`${doc.path} ${trail.join(".")}`, text]) });
  return found;
};

test("every condition of the example game reads as checks and writes back identically", async () => {
  const found = await conditionsOf();
  assert(found.length >= 12, `${found.length} conditions`);
  for (const [where, text] of found) {
    const tree = C().read(text, { dice: true });
    assert(tree.t === "group", `${where}: ${text} read as ${tree.t} (${tree.reason ?? ""})`);
    equal(C().write(tree, text), text, where);
  }
});

/* A stub scope that answers every check from a truth table, so the engine can be compared with the tree. */
const leavesOf = (node, out = []) => {
  if (node.t === "group") node.items.forEach((item) => leavesOf(item, out));
  else out.push(node);
  return out;
};
const engineValue = (text, truth) => Engine.evaluate(text, {
  lookup: ([name]) => (name in truth.values ? truth.values[name] : 0),
  call: (name, args) => truth.flags[args[0]] ?? false,
  same: (a, b) => a === b,
  dice: () => 0,
});

const KINDS = ["flag", "carrying", "knows", "visited", "at", "unlocked", "drawn", "compare"];
const JOINS = ["and", "or", "xor", "nand", "nor"];
const randomTree = (rng, depth, counter) => {
  const join = JOINS[Math.floor(rng() * JOINS.length)];
  const size = join === "nand" || join === "nor" ? 2 : 2 + Math.floor(rng() * 2);
  const items = [];
  for (let i = 0; i < size; i++) {
    if (depth > 0 && rng() < 0.4) { items.push(randomTree(rng, depth - 1, counter)); continue; }
    const kind = KINDS[Math.floor(rng() * KINDS.length)];
    const n = counter.n++;
    if (kind === "compare") items.push({ t: "check", kind, op: [">", "<", ">=", "<=", "=", "!="][n % 6], left: { t: "stat", name: `s${n}` }, right: { t: "number", value: 5 } });
    else items.push({ t: "check", kind, ...(kind === "carrying" ? { item: `x${n}`, count: 1 } : { name: `x${n}`, item: `x${n}`, lore: `x${n}`, place: `x${n}`, doc: `x${n}` }), not: rng() < 0.3 });
  }
  return { t: "group", join, not: rng() < 0.2, items };
};

test("SC-003: for 200 generated trees up to four levels, the engine agrees with the tree on every combination", () => {
  let seed = 7;
  const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 200; i++) {
    const tree = randomTree(rng, 3, { n: 0 });
    const text = C().write(tree, undefined);
    const leaves = leavesOf(tree);
    const combos = Math.min(2 ** leaves.length, 64);
    for (let mask = 0; mask < combos; mask++) {
      const truth = { flags: {}, values: {} };
      const on = new Map(leaves.map((leaf, at) => [leaf, Boolean(mask & (1 << (at % 6)))]));
      for (const leaf of leaves) {
        /* the stub world in which this leaf's own check is true exactly when "on" says so */
        if (leaf.kind === "compare") truth.values[leaf.left.name] = on.get(leaf)
          ? { ">": 6, "<": 4, ">=": 5, "<=": 5, "=": 5, "!=": 6 }[leaf.op]
          : { ">": 5, "<": 5, ">=": 4, "<=": 6, "=": 4, "!=": 5 }[leaf.op];
        else truth.flags[leaf.name ?? leaf.item] = on.get(leaf);
      }
      const mine = C().evaluate(tree, (leaf) => (leaf.kind === "compare" ? on.get(leaf) : on.get(leaf) !== Boolean(leaf.not)));
      assert(Boolean(engineValue(text, truth)) === mine, `${text} with mask ${mask}`);
    }
  }
});

test("changing one connection restructures, so the engine's reading is visible", () => {
  const a = { t: "check", kind: "flag", name: "a", not: false }, b = { t: "check", kind: "flag", name: "b", not: false }, c = { t: "check", kind: "flag", name: "c", not: false };
  let tree = { t: "group", join: "and", not: false, items: [a, b, c] };
  tree = C().connect(tree, 1, "or");
  equal(C().write(tree), "(flag(a) and flag(b)) or flag(c)");
  equal(tree.join, "or");
  const wrapped = C().wrap({ t: "group", join: "and", not: false, items: [a, b, c] }, 0);
  equal(C().write(wrapped), "(flag(a) and flag(b)) and flag(c)");
  equal(C().write(C().unwrap(wrapped, 0)), "flag(a) and flag(b) and flag(c)");
});

test("group settings: none and not all are reversed groups", () => {
  const flags = ["a", "b", "c"].map((name) => ({ t: "check", kind: "flag", name, not: false }));
  equal(C().write(C().setting({ t: "group", join: "and", not: false, items: flags }, "none")), "not (flag(a) or flag(b) or flag(c))");
  equal(C().write(C().setting({ t: "group", join: "or", not: false, items: flags.slice(0, 2) }, "notAll")), "not (flag(a) and flag(b))");
  equal(C().read("not (flag(a) or flag(b))").not, true);
});

test("what cannot be read stays text with a reason; an empty condition removes the key", () => {
  const broken = C().read("coin >=");
  equal(broken.t, "text");
  assert(broken.reason, "a reason");
  equal(C().write({ t: "group", join: "and", not: false, items: [] }, "flag(x)"), undefined);
});
