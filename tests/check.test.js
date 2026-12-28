/* The checker reports exactly what it reported before it was rebuilt on Engine.walk (tests/baseline/check.json). */
group("Engine: checker parity");

const baseline = fetch("baseline/check.json").then((response) => response.json());
const reported = (files) => {
  Engine.check(Fixtures.library(files));
  return Engine.problems.list.map(({ message, where }) => ({ message, where }));
};

test("game-example: same problems as the baseline", async () => {
  equal(reported(await Fixtures.game()), (await baseline).game);
});

test("broken fixtures: same problems, messages and order as the baseline", async () => {
  equal(reported(await Fixtures.broken()), (await baseline).broken);
});

test("a draw by tag from the whole game: accepted when something carries the tags, reported in plain words when nothing does", () => {
  const files = (value) => [
    { path: "game.md", text: `---\nstart: camp\nfoe: ${value}\n---\n` },
    { path: "camp.md", text: "---\ntype: location\n---\n" },
    { path: "foes/wolf.md", text: "---\ntags: foe\n---\n" },
  ];
  equal(reported(files("/drawfrom(tag=foe)")).map((p) => p.message).filter((m) => /tagged|draw from/.test(m)), []);
  const found = reported(files("/drawuniquefrom(tag=ghost)")).map((p) => p.message);
  assert(found.some((p) => p.includes('Nothing in the game is tagged "ghost" to draw from.')), JSON.stringify(found));
});

test("tables: every broken row, a total of 0, no rows, and a table reaching itself are reported in plain words", () => {
  const base = [
    { path: "game.md", text: "---\nstart: camp\n---\n" },
    { path: "camp.md", text: "---\ntype: location\n---\n" },
    { path: "ring.md", text: "---\ntype: item\ntags: shiny\n---\n" },
  ];
  const table = (rows) => reported([...base, { path: "chest.md", text: `---\ntype: table\nentries:\n${rows}---\n` }]).map((p) => p.message);
  equal(table("  - pick: ring\n    weight: 3\n  - tag: shiny\n  - nothing: true\n    weight: 1\n"), [], "a valid table");
  const found = table("  - pick: crown\n    weight: 1\n  - tag: dull\n    weight: 1\n  - table: ring\n    weight: 1\n  - pick: ring\n    weight: 1.5\n  - weight: 2\n");
  for (const words of ['there is no document called "crown"', 'nothing in the game is tagged "dull"', '"ring" is not a table', "a whole number of 0 or more", "a row is one element"])
    assert(found.some((m) => m.includes(words)), `${words} in ${JSON.stringify(found)}`);
  assert(table("  - pick: ring\n    weight: 0\n").some((m) => m.includes("add up to 0")), "a total of 0");
  const loop = reported([...base,
    { path: "a.md", text: "---\ntype: table\nentries:\n  - table: b\n---\n" },
    { path: "b.md", text: "---\ntype: table\nentries:\n  - table: a\n---\n" }]).map((p) => p.message);
  assert(loop.some((m) => m.includes("reaches itself")), JSON.stringify(loop));
});
