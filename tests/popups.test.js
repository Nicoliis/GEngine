/* The pop-up stack: inner Done hands back, only the outermost Done writes, Cancel discards (spec 003 FR-024). */
group("Editor: the pop-up stack");

test("three levels: trail, inner Done, Cancel, outermost Done writes once with one undo entry", async () => {
  const page = await editorPage();
  try {
    const P = page.win.Editor.popup;
    const dialog = page.doc.getElementById("popup");
    const level = (title, value, onRender) => ({ title, value, describe: (v) => String(v.n), render: (draft, api) => { onRender?.(draft, api); const p = page.doc.createElement("p"); p.textContent = `${title} ${draft.n}`; return p; } });
    let apiA, apiB;
    const outer = P.open(level("A", { n: 1 }, (d, api) => { apiA = api; }));
    const b = apiA.open(level("B", { n: 2 }, (d, api) => { apiB = api; }));
    const c = apiB.open(level("C", { n: 3 }));
    equal(dialog.querySelector(".trail").textContent.replace(/\s+/g, " ").trim(), "A › B › C");
    equal(P.depth, 3);
    P.draft.n = 30;
    page.doc.querySelector("#popup .popup-done").click();
    equal((await c).n, 30, "inner Done hands the value back");
    page.doc.querySelector("#popup .popup-cancel").click();
    equal(await b, undefined, "Cancel discards");
    equal(P.depth, 1);
    P.draft.n = 9;
    page.doc.querySelector("#popup .popup-done").click();
    equal((await outer).n, 9, "the outermost Done gives the value to the field");
    equal(P.depth, 0);
    equal(dialog.open, false);
  } finally { page.remove(); }
});

test("Escape is Cancel, and leaving the document with unsaved pop-up changes asks first", async () => {
  const page = await editorPage();
  try {
    const P = page.win.Editor.popup;
    const opened = P.open({ title: "A", value: { n: 1 }, describe: () => "", render: () => page.doc.createElement("p") });
    page.doc.getElementById("popup").dispatchEvent(new page.win.Event("cancel"));
    equal(await opened, undefined);
    P.open({ title: "A", value: { n: 1 }, describe: () => "", render: () => page.doc.createElement("p") });
    P.draft.n = 2;
    let asked = 0;
    page.win.confirm = () => { asked++; return true; };
    await openDoc(page, "items/bread.md");
    equal(asked, 1, "asked before leaving");
    equal(P.depth, 0, "the pop-ups were cancelled");
  } finally { page.remove(); }
});

test("a field's outermost Done writes the document once, as one undo entry", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/market.md");
    page.doc.getElementById("tab-actions").click();
    const field = page.doc.querySelector(`#form [data-trail='["actions",0,"if"]'] .logic-field`);
    assert(field, "the action's Only if is a one-line field");
    field.click();
    const P = page.win.Editor.popup;
    P.draft.items[0].right.value = 3;
    page.doc.querySelector("#popup .popup-done").click();
    await wait(700);
    equal(page.win.Editor.state.docs.get("places/market.md").meta.actions[0].if, "coin >= 3");
    equal(page.win.Editor.history.done.length, 1, "one undo entry");
  } finally { page.remove(); }
});
