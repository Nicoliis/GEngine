/* The summary of every document: parts that open their step, and "also" lines for what flows cannot express. */
group("Editor: summaries and cards (US3)");

const summaries = async () => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  return Object.fromEntries(files.map(({ path, text }) => [path, Editor.summary(Editor.readDocument(text), path)]));
};

test("bread: consumable, usable if, when used", async () => {
  const parts = (await summaries())["items/bread.md"].parts.map((part) => part.text);
  for (const text of ["consumable", "Usable if: Food is less than 10", "When used: +3 Food"]) assert(parts.includes(text), `missing "${text}" in ${JSON.stringify(parts)}`);
});

test("the clearing's step that lines cannot express (connecting places) is an also line that opens Actions", async () => {
  const also = (await summaries())["woods/clearing.md"].also;
  const connect = also.find((line) => line.text.startsWith("Light the way home"));
  assert(connect, JSON.stringify(also));
  equal([connect.view, connect.trail.slice(0, 3)], ["actions", ["actions", 1, "do"]]);
  assert(!also.some((line) => line.text.startsWith("Read the old marker")), "its branch is no longer an also line: it opens in the steps screen");
});

test("the smith's own key is an also line", async () => {
  const also = (await summaries())["origins/smith.md"].also;
  assert(also.some((line) => line.trail[0] === "home"), JSON.stringify(also));
});

test("every document has a summary, and nothing is listed twice", async () => {
  for (const [path, { title, parts, also }] of Object.entries(await summaries())) {
    assert(title, `${path} has a title`);
    const texts = [...parts, ...also].map((p) => p.text);
    equal(texts.length, new Set(texts).size, path);
  }
});
