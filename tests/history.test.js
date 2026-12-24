/* Undo and redo over every kind of change; undoing everything leaves the files exactly as they were. */
group("Editor: undo and redo");

const typeIn = (page, input, text) => { input.value = text; input.dispatchEvent(new page.win.Event("input")); };
const press = (page, target, key, extra = {}) => target.dispatchEvent(new page.win.KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true, ...extra }));
const textsOf = (page) => Object.fromEntries([...page.win.Editor.state.docs].map(([path, doc]) => [path, page.win.Editor.writeDocument(doc)]).sort(([a], [b]) => a.localeCompare(b)));

test("undo everything after an edit, a create, a rename and a delete: the files are as they were", async () => {
  const page = await editorPage();
  try {
    const before = textsOf(page);
    const H = page.win.Editor.history;
    await openDoc(page, "stats/food.md");
    page.doc.getElementById("tab-header")?.click();
    typeIn(page, page.doc.querySelector(`[data-trail='["max"]'] input`), "12");
    await wait(700);
    page.win.Editor.test.create("pages/extra.md", "---\nname: Extra\n---\nHi\n");
    page.win.Editor.test.rename("lore/old-song.md", "lore/song.md");
    page.win.Editor.test.remove("items/pass.md");
    equal(H.done.length, 4, "four changes");
    for (let i = 0; i < 4; i++) H.undo();
    equal(textsOf(page), before, "byte-identical after undoing everything");
    equal(page.win.Editor.test.unsaved(), false, "nothing to save");
    for (let i = 0; i < 4; i++) H.redo();
    assert(page.win.Editor.state.docs.has("lore/song.md") && !page.win.Editor.state.docs.has("items/pass.md"), "redo restores");
    H.undo();
    page.win.Editor.test.create("pages/other.md", "Hello\n");
    equal(H.undone.length, 0, "a new change empties redo");
  } finally { page.remove(); }
});

test("typing in one field is one change, and Ctrl+Z inside a text box is left to the box", async () => {
  const page = await editorPage();
  try {
    const H = page.win.Editor.history;
    await openDoc(page, "stats/food.md");
    page.doc.getElementById("tab-header")?.click();
    const box = page.doc.querySelector(`[data-trail='["max"]'] input`);
    for (const text of ["1", "11", "111", "11", "12"]) typeIn(page, box, text);
    await wait(700);
    equal(H.done.length, 1, "one change");
    press(page, box, "z");
    equal(H.done.length, 1, "Ctrl+Z in a box does not undo the editor");
    press(page, page.doc.body, "z");
    equal(H.done.length, 0, "Ctrl+Z elsewhere undoes");
  } finally { page.remove(); }
});

test("an undo says what it undid, and opens that document", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/bread.md");
    [...page.doc.querySelectorAll(".card-view .part")].find((b) => b.textContent.includes("+3 Food")).click();
    typeIn(page, page.doc.querySelector("#flow .line input.amount"), "4");
    [...page.doc.querySelectorAll("#flow button")].find((b) => b.textContent.trim() === "Done").click();
    await wait(700);
    await openDoc(page, "stats/coin.md");
    page.doc.getElementById("undo").click();
    equal(page.doc.getElementById("message").textContent, "Undone: Bread, When used: +4 Food");
    equal(page.win.Editor.state.current, "items/bread.md", "the document is opened");
    page.doc.getElementById("redo").click();
    equal(page.doc.getElementById("message").textContent, "Redone: Bread, When used: +4 Food");
  } finally { page.remove(); }
});
