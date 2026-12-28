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
