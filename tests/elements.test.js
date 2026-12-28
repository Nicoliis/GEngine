/* The editor's element renderer (editor/elements.js, specs/005-editor-html-elements/contracts/editor-elements.md):
   escaping, focus and typing kept across redraws, identity by data-key, no wrapper, parts, failure and cleanup.
   The test elements are in tests/elements/. */
(() => {
  group("Editor elements: the renderer");

  let loading;
  const loaded = () => (loading ??= Editor.ready.then(() => Editor.ui.load(["test-echo", "test-child", "test-two-roots", "test-hidden", "test-missing"], "elements/")));
  const sandbox = () => {
    const box = document.getElementById("sandbox");
    box.hidden = false;
    box.replaceChildren();
    return box;
  };
  const tick = () => new Promise((done) => setTimeout(done, 0));

  test("author text is shown as text, never read as markup", async () => {
    await loaded();
    const text = `<b>bold</b> & "quotes" 'single' \${x} <script>window.BAD = 1</script>`;
    const root = Editor.ui.mount("test-echo", { text, items: [text] });
    sandbox().append(root);
    equal(root.querySelector(".text").textContent, text);
    equal(root.querySelector("li").textContent, text);
    equal(root.querySelectorAll("b, script").length, 0, "no element came from the text");
    equal(globalThis.BAD, undefined);
  });

  test("no wrapper: the template's one root is the element, marked with its name", async () => {
    await loaded();
    const box = sandbox();
    box.append(Editor.ui.mount("test-echo", { text: "a" }));
    equal(box.children.length, 1);
    equal(box.firstElementChild.className, "echo");
    equal(box.firstElementChild.dataset.ed, "test-echo");
    assert(getComputedStyle(box.querySelector(".count")).fontWeight >= 700, "its own style applies");
  });

  test("?attr is there only when true, and .value sets the live value", async () => {
    await loaded();
    const root = Editor.ui.mount("test-echo", { text: "a", off: true, value: "hello", choice: "b" });
    sandbox().append(root);
    assert(root.querySelector(".more").disabled, "disabled when true");
    equal(root.querySelector(".box").value, "hello");
    equal(root.querySelector(".pick").value, "b");
    Editor.ui.instance(root).update({ text: "a", off: false, value: "bye", choice: "c" });
    assert(!root.querySelector(".more").disabled, "not disabled when false");
    equal(root.querySelector(".box").value, "bye");
    equal(root.querySelector(".pick").value, "c");
  });

  test("a redraw keeps focus, the typed value, the cursor and the scroll of the field being typed in", async () => {
    await loaded();
    const root = Editor.ui.mount("test-echo", { text: "a", value: "from file" });
    sandbox().append(root);
    const el = Editor.ui.instance(root);
    for (const selector of [".box", ".area"]) {
      const field = root.querySelector(selector);
      field.focus();
      field.value = "typed by the author\n".repeat(selector === ".area" ? 30 : 1).trim();
      field.setSelectionRange(3, 7);
      const scroll = field.scrollTop;
      el.update({ text: "changed around it", value: "from file", items: ["x", "y"] });
      equal(root.querySelector(selector), field, `${selector}: the same node`);
      equal(document.activeElement, field, `${selector}: still focused`);
      assert(field.value.startsWith("typed by the author"), `${selector}: the typed text is kept`);
      equal([field.selectionStart, field.selectionEnd], [3, 7], `${selector}: the cursor is kept`);
      equal(field.scrollTop, scroll, `${selector}: the scroll is kept`);
    }
    equal(root.querySelector(".text").textContent, "changed around it");
  });

  test("a redraw keeps a focused select and an opened details as they are", async () => {
    await loaded();
    const root = Editor.ui.mount("test-echo", { text: "a", choice: "a" });
    sandbox().append(root);
    const details = root.querySelector("details");
    details.open = true;
    const pick = root.querySelector(".pick");
    pick.focus();
    pick.value = "c";
    Editor.ui.instance(root).update({ text: "b", choice: "a" });
    assert(root.querySelector("details").open, "details stays open");
    equal(root.querySelector(".pick"), pick);
    equal(pick.value, "c", "the author's choice wins while focused");
    equal(document.activeElement, pick);
  });

  test("nodes with the same data-key stay the same node when the list is reordered", async () => {
    await loaded();
    const root = Editor.ui.mount("test-echo", { text: "a", items: ["one", "two", "three"] });
    sandbox().append(root);
    const before = Object.fromEntries([...root.querySelectorAll("li")].map((li) => [li.dataset.key, li]));
    Editor.ui.instance(root).update({ text: "a", items: ["three", "one", "four"] });
    const after = [...root.querySelectorAll("li")];
    equal(after.map((li) => li.textContent), ["three", "one", "four"]);
    equal(after[0], before.three);
    equal(after[1], before.one);
    assert(!before.two.isConnected, "a removed item leaves the page");
  });

  test("events are delegated and a redraw from state patches in place", async () => {
    await loaded();
    const root = Editor.ui.mount("test-echo", { text: "a" });
    sandbox().append(root);
    const button = root.querySelector(".more");
    button.click();
    button.click();
    equal(root.querySelector(".count").textContent, "2");
    equal(root.querySelector(".more"), button, "the button was not replaced");
  });

  test("a part is included in place, updated by its parent, and cleaned up when removed", async () => {
    await loaded();
    globalThis.TEST_CHILD_TIMERS = 0;
    const root = Editor.ui.mount("test-echo", { text: "a", child: "first" });
    sandbox().append(root);
    await tick();
    const child = root.querySelector(".child");
    equal(child.textContent, "first");
    equal(child.dataset.ed, "test-child");
    equal(globalThis.TEST_CHILD_TIMERS, 1, "mounted ran once");
    Editor.ui.instance(root).update({ text: "a", child: "second" });
    equal(root.querySelector(".child"), child, "the same part, given new props");
    equal(child.textContent, "second");
    Editor.ui.instance(root).update({ text: "a" });
    await tick();
    assert(!child.isConnected, "the part left with its placeholder");
    equal(globalThis.TEST_CHILD_TIMERS, 0, "its cleanup ran");
  });

  test("data() returning false hides the element; returning data shows it again", async () => {
    await loaded();
    const root = Editor.ui.mount("test-hidden", { show: false, text: "x" });
    const box = sandbox();
    box.append(root);
    assert(box.firstElementChild.hidden, "hidden");
    Editor.ui.instance(box.firstElementChild).update({ show: true, text: "shown" });
    equal(box.firstElementChild.textContent.trim(), "shown");
    assert(!box.firstElementChild.hidden, "shown again");
  });

  test("a missing file, a template with two roots, or an unknown name says so in plain words", async () => {
    await loaded();
    const errors = [];
    const keep = console.error, report = globalThis.reportError;
    console.error = (...args) => errors.push(args.join(" "));
    globalThis.reportError = (error) => errors.push(error.message);
    try {
      for (const [name, words] of [["test-missing", "could not be read"], ["test-two-roots", "one root element"], ["test-nowhere", "no \"test-nowhere\""]]) {
        const root = Editor.ui.mount(name, {});
        equal(root.dataset.ed, name);
        assert(root.textContent.includes(`The editor part "${name}" could not be loaded`), `${name}: ${root.textContent}`);
        assert(root.textContent.includes(words), `${name} says why: ${root.textContent}`);
      }
      const ok = Editor.ui.mount("test-echo", { text: "still works" });
      equal(ok.querySelector(".text").textContent, "still works");
    } finally { console.error = keep; globalThis.reportError = report; }
  });
})();

(() => {
  group("Editor elements: adding one, and one that is broken (spec 005 US3)");

  test("a new view is one file and one entry in the list: it shows, and follows the document opened", async () => {
    const page = await editorPage();
    try {
      await page.win.Editor.ui.load(["name-only"], "../tests/elements/");
      await openDoc(page, "items/bread.md");
      page.doc.getElementById("tab-name-only").click();
      await wait();
      equal(page.doc.querySelector("#form .name-only-text").textContent, "bread");
      await openDoc(page, "stats/food.md");
      page.doc.getElementById("tab-name-only").click();
      await wait();
      equal(page.doc.querySelector("#form .name-only-text").textContent, "food");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("an element whose file is missing says so in plain words where it is used, and the editor keeps working", async () => {
    const page = await editorPage();
    try {
      const logged = [];
      page.win.console.error = (...args) => logged.push(args.map(String).join(" "));
      await page.win.Editor.ui.load(["nowhere-to-be-found"], "../tests/elements/");
      const node = page.win.Editor.ui.mount("nowhere-to-be-found", {});
      assert(node.textContent.includes('The editor part "nowhere-to-be-found" could not be loaded'), node.textContent);
      assert(logged.some((line) => line.includes("editor/elements/nowhere-to-be-found.html")), "the file is named in the log");
      await openDoc(page, "items/bread.md");
      equal(page.doc.querySelector("#form .card-title").textContent.includes("Bread"), true, "the editor still opens documents");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("old code and elements work inside each other: a mounted element in a node made by hand, and a node in an element, each redrawn without losing focus", async () => {
    await Editor.ready;
    const box = document.getElementById("sandbox");
    box.hidden = false;
    const hand = document.createElement("div");
    box.replaceChildren(hand);
    const echo = Editor.ui.mount("test-echo", { text: "inside a hand-made node", child: "part" });
    hand.append(echo);
    const field = echo.querySelector(".box");
    field.focus();
    Editor.ui.instance(echo).update({ text: "redrawn", child: "part again" });
    equal(document.activeElement, field, "focus kept in the element inside hand-made code");
    equal(echo.querySelector(".child").textContent, "part again", "its part follows");
    const made = document.createElement("span");
    made.className = "made-by-hand";
    const holder = Editor.ui.mount("controls/pair", { nodes: [made] });
    box.append(holder);
    Editor.ui.instance(holder).update({ nodes: [made] });
    equal(holder.querySelector(".made-by-hand"), made, "a node given to an element stays the same node");
  });
})();

(() => {
  group("Editor elements: author text in the real editor (spec 005 FR-010)");

  test("a name with markup characters shows as plain text in the list, the card and the Workshop board", async () => {
    const page = await editorPage();
    try {
      const name = `<b>bold</b> & "quotes" \${x} <img src=x onerror=window.BAD=1>`;
      const doc = page.win.Editor.state.docs.get("items/bread.md");
      doc.meta.name = name;
      page.win.Editor.changed();
      await openDoc(page, "items/bread.md");
      await wait(400);
      assert(page.doc.querySelector('#list .doc[title="items/bread.md"]').textContent.includes(name), "the list shows the name as written");
      assert(page.doc.querySelector("#form .card-title").textContent.includes(name), "the card shows the name as written");
      page.win.Editor.app.showMode("workshop");
      await wait(200);
      const card = page.doc.querySelector('#workshop .ws-card[data-id="items/bread.md"] .ws-card-title');
      equal(card.textContent, name, "the board shows the name as written");
      equal(page.doc.querySelectorAll("#list b, #form b, #workshop .board b, #workshop img").length, 0, "no element came from the name");
      equal(page.win.BAD, undefined);
      equal(page.errors, []);
    } finally { page.remove(); }
  });
})();

(() => {
  group("Editor elements: hidden by other code stays hidden");

  test("a root that code hid stays hidden through a redraw; one its data() hid shows again when there is data", async () => {
    await Editor.ready;
    const box = document.getElementById("sandbox");
    box.hidden = false;
    const root = Editor.ui.mount("test-echo", { text: "a" });
    box.replaceChildren(root);
    root.hidden = true;
    Editor.ui.instance(root).update({ text: "b" });
    equal(root.hidden, true, "hidden by code, still hidden");
    equal(root.querySelector(".text").textContent, "b", "and still redrawn");
  });

  test("Workshop: closing the quest log (and any sheet) hides it and shows the board again", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const d = page.doc;
      const sheet = () => d.querySelector("#workshop .ws-sheet");
      [...d.querySelectorAll("#workshop .ws-top button")].find((b) => b.textContent === "📜 Quests").click();
      await wait();
      equal(sheet().hidden, false, "the quest log is open");
      sheet().querySelector(".ws-sheet-close").click();
      await wait();
      equal(sheet().hidden, true, "closed");
      equal(d.querySelector("#workshop .ws-viewport").hidden, false, "the board is visible");
      page.win.Editor.workshop.flip("places/market.md");
      await wait();
      equal(sheet().hidden, false, "a card opens");
      sheet().querySelector(".ws-back").click();
      await wait();
      equal(sheet().hidden, true, "← Board closes the card");
      equal(page.errors, []);
    } finally { page.remove(); }
  });
})();
