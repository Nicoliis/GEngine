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
