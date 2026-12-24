/* The editor never changes a file it did not need to, and a rewritten header still means the same. */
group("Editor: saving keeps files exact");

test("every game-example document saves byte for byte when nothing changed", async () => {
  for (const { path, text } of await Fixtures.game())
    equal(Editor.writeDocument(Editor.readDocument(text)), text, path);
});

test("the CRLF document and the commented header are among them", async () => {
  const files = await Fixtures.game();
  assert(files.find((file) => file.path === "lore/old-song.md").text.includes("\r\n"), "old-song.md should use CRLF");
  assert(/^\s*#\s/m.test(Editor.readDocument(files.find((file) => file.path === "places/village.md").text).head), "village.md should have a header comment");
});

test("a rewritten header reads back to the same values and prose", async () => {
  for (const { path, text } of await Fixtures.game()) {
    const doc = Editor.readDocument(text);
    doc.original = {}; /* forces the header to be written from its values */
    const again = Editor.readDocument(Editor.writeDocument(doc));
    equal(again.error, "", `${path} error`);
    equal(again.meta, doc.meta, `${path} values`);
    equal(again.body, doc.body, `${path} prose`);
  }
});

test("a header that cannot be read keeps its text exactly", async () => {
  const { text } = (await Fixtures.broken()).find((file) => file.path === "cases/tabbed.md");
  const doc = Editor.readDocument(text);
  assert(doc.error.includes("tabs"), `error: ${doc.error}`);
  equal(Editor.writeDocument(doc), text);
});
