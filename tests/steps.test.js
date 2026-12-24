/* Lists of steps with "only if" branches: read into lines and written back without loss (spec 003 Story 5). */
group("Editor: steps with branches");

const clearing = async () => Fixtures.library(await Fixtures.game()).docs.get("woods/clearing").meta.actions[0].do;

test("the clearing's nested branch reads as branch lines, two levels deep", async () => {
  const lines = Editor.lines.fromEffects(await clearing());
  equal(lines.map((line) => line.word), ["if"]);
  equal(lines[0].condition, "nerve >= 2");
  equal(lines[0].then[0].word, "if");
  equal(lines[0].then[0].condition, "has(bread)");
  equal(lines[0].then[0].then.map((line) => line.word), ["say", "teach"]);
});

test("an unchanged list is the same value, and unchanged entries keep their objects", async () => {
  const value = await clearing();
  equal(Editor.lines.toEffects(Editor.lines.fromEffects(value), value) === value, true);
});

test("a change inside a branch writes only that branch", async () => {
  const value = await clearing();
  const lines = Editor.lines.fromEffects(value);
  lines[0].else[0].text = "Too dark.";
  const written = Editor.lines.toEffects(lines, value);
  equal(written[0].else, [{ say: "Too dark." }]);
  equal(written[0].then, value[0].then, "the then side is unchanged");
});

test("a new branch line writes if / then / else", () => {
  const lines = [{ word: "if", condition: "has(bread)", then: [{ word: "say", text: "Yum" }], else: [] }];
  equal(Editor.lines.toEffects(lines, undefined), [{ if: "has(bread)", then: [{ say: "Yum" }] }]);
});
