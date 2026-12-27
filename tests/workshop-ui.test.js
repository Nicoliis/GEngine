/* Workshop mode in the real editor (in a frame): phone layout, the side sheet on desktop, switching modes, the first
   screen's few actions, the picker showing uses, the question about # comments, and nothing rewritten by looking. */
(() => {
  group("Workshop: the editor in Workshop mode");

  const ws = (page) => page.win.Editor.workshop;
  const visible = (page, root) => layoutChecks.visibleControls(page).filter((node) => root.contains(node));
  const smallIn = (page, selector) => {
    const root = page.doc.querySelector(selector);
    return visible(page, root).map((node) => [node, node.getBoundingClientRect()])
      .filter(([, box]) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(([node, box]) => `${node.tagName.toLowerCase()} "${(node.textContent || node.getAttribute("aria-label") || "").trim().slice(0, 24)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
  };

  test("a fresh profile opens Workshop mode; the board shows every document as a card", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      assert(!page.doc.getElementById("workshop").hidden, "Workshop mode is shown");
      assert(page.doc.getElementById("work").hidden, "the advanced editor is hidden");
      const paths = [...page.doc.querySelectorAll("#workshop .board .ws-card")].map((node) => node.dataset.id).filter((id) => !id.startsWith("bag:"));
      equal(paths.length, page.win.Editor.app.documents().size);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("at 360 × 640: no sideways scroll and 44 × 44 controls on the board, the stack, a card, the picker, more tools and the profile", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const wide = () => page.doc.documentElement.scrollWidth <= 360;
      assert(wide(), `board: page is ${page.doc.documentElement.scrollWidth} px wide`);
      equal(smallIn(page, ".ws-top"), [], "top bar");
      equal(smallIn(page, ".ws-note"), [], "note");
      ws(page).profile.update((p) => { p.view = "stack"; });
      ws(page).refresh();
      assert(wide(), "stack: no sideways scroll");
      equal(smallIn(page, ".ws-stack"), [], "stack");
      ws(page).flip("places/market.md");
      await wait();
      assert(wide(), "card: no sideways scroll");
      equal(smallIn(page, ".ws-sheet"), [], "card");
      page.doc.querySelector('#workshop .ws-pin[data-coach="pin:player-can"] .ws-blank').click();
      await wait();
      equal(smallIn(page, ".ws-picker"), [], "picker");
      page.doc.querySelector(".ws-picker .ws-sheet-head button").click();
      page.doc.querySelector("#workshop .ws-add-pin").click();
      [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("More tools")).click();
      await wait();
      equal(smallIn(page, ".ws-sheet"), [], "more tools");
      page.doc.querySelector("#workshop .ws-more-toggle").click();
      [...page.doc.querySelectorAll("#workshop .ws-more button")].find((b) => b.textContent === "Your profile").click();
      equal(smallIn(page, ".ws-sheet"), [], "profile");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("SC-002: a fresh profile and a new game show at most 6 actions outside the menus", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      page.win.Editor.app.newGame({ workshop: true });
      await wait(400);
      const shown = visible(page, page.doc.querySelector("#workshop .ws-top"));
      assert(shown.length <= 6, `${shown.length}: ${shown.map((n) => n.textContent.trim() || n.getAttribute("aria-label")).join(", ")}`);
      equal([...page.doc.querySelectorAll("#workshop .board .ws-card")].length, 1, "only the game card");
      assert(page.doc.querySelector("#workshop .ws-note").textContent.includes("Quest 1 of 8"), "quest 1 is shown");
    } finally { page.remove(); }
  });

  test("quests 1 and 2 by tapping and typing: each is stamped done, recorded, and offers Try it", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      app.newGame({ workshop: true });
      await wait(400);
      const type = (node, text) => { node.value = text; node.dispatchEvent(new page.win.Event("input", { bubbles: true })); };
      d.querySelector('#workshop .board .ws-card[data-coach="card:game"] .ws-card-button').click();
      await wait();
      type(d.querySelector("#workshop .ws-name"), "The Last Lamp");
      type(d.querySelector("#workshop .ws-text"), "Tonight, you carry the last flame.");
      await wait(450);
      assert(d.querySelector("#workshop .ws-note").textContent.includes("Done"), `quest 1 stamped: ${d.querySelector("#workshop .ws-note").textContent}`);
      assert(d.querySelector('#workshop [data-coach="try-it"]'), "Try it is offered");
      assert(ws(page).profile.get().questsDone.includes("q1-first-page"), "recorded in the profile");

      d.querySelector('#workshop [data-coach="new-card"]').click();
      d.querySelector('#workshop [data-coach="kind:place"]').click();
      type(d.querySelector("#workshop .ws-new-card-form input"), "Lamp-lit square");
      [...d.querySelectorAll("#workshop .ws-new-card-form button")].find((b) => b.textContent === "Done").click();
      await wait();
      const made = [...app.documents().keys()].find((path) => path.startsWith("places/"));
      equal(made, "places/lamp-lit-square.md");
      ws(page).flip("game.md");
      await wait();
      d.querySelector("#workshop .ws-add-pin").click();
      [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("Play starts at")).click();
      await wait();
      d.querySelector('#workshop .ws-pin[data-coach="pin:starts-at"] .ws-blank').click();
      await wait();
      [...d.querySelectorAll(".ws-picker .ws-choice")].find((b) => b.textContent === "Lamp-lit square").click();
      await wait(450);
      equal(app.documents().get("game.md").meta.start, "lamp-lit-square");
      assert(ws(page).profile.get().questsDone.includes("q2-somewhere-to-stand"), "quest 2 recorded");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("quest 4 on a phone: one step at a time with Next and Back, the quest stays above every sheet, and closing the item shows it on the board", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      page.win.Editor.load([
        { path: "game.md", text: "---\ntitle: The Last Lamp\nstart: square\n---\nTonight.\n" },
        { path: "places/square.md", text: "---\ntype: location\nadjacent: lane\n---\nCobbles.\n" },
        { path: "places/lane.md", text: "---\ntype: location\n---\nA lane.\n" },
      ], null);
      await wait(450);
      const note = () => d.querySelector("#workshop .ws-note");
      const said = () => note().textContent;
      const click = (label) => [...note().querySelectorAll("button")].find((b) => b.textContent === label).click();
      /* The quest is its own part above the lower part: whatever opens below never covers it. */
      const above = (selector) => {
        const quest = note().getBoundingClientRect(), below = d.querySelector(selector).getBoundingClientRect();
        assert(quest.height > 0 && quest.bottom <= below.top + 1, `the quest (${Math.round(quest.top)}–${Math.round(quest.bottom)}) is above ${selector} (from ${Math.round(below.top)})`);
      };
      click("Start");
      assert(d.getElementById("workshop").classList.contains("following"), "following a quest");
      assert(said().includes("Step 1 of 3") && said().includes("Tap + New card, choose Item"), said());
      d.querySelector('#workshop [data-coach="new-card"]').click();
      above("#workshop .ws-sheet");
      d.querySelector('#workshop [data-coach="kind:item"]').click();
      const input = d.querySelector("#workshop .ws-new-card-form input");
      input.value = "Candle stub";
      [...d.querySelectorAll("#workshop .ws-new-card-form button")].find((b) => b.textContent === "Done").click();
      await wait(400);
      assert(said().includes("Step 2 of 3") && said().includes("Write what it looks like"), `the files moved it on: ${said()}`);
      above("#workshop .ws-sheet");
      click("Next step →");
      assert(said().includes("Step 3 of 3") && said().includes("Open a place"), `Next shows the next step: ${said()}`);
      click("← Back");
      assert(said().includes("Step 2 of 3"), `Back shows the step before: ${said()}`);
      const text = d.querySelector("#workshop .ws-text");
      text.value = "A finger of tallow.";
      text.dispatchEvent(new page.win.Event("input", { bubbles: true }));
      await wait(450);
      assert(said().includes("Step 3 of 3") && said().includes("Open a place"), `the last step is shown, not forgotten: ${said()}`);
      assert(d.querySelector('#workshop .ws-coached[data-coach="add-pin"]'), "+ Pin is outlined for the step shown");
      /* Empty parts must never be written out as words: the quest, a collapsed note, a short picker, a lock. */
      const noNull = (where) => { const words = d.querySelector("#workshop").textContent; assert(!/\bnull\b|\bundefined\b/.test(words), `${where}: "null" on screen`); };
      noNull("card while following");
      d.querySelector("#workshop .ws-note-toggle").click();
      noNull("collapsed note");
      d.querySelector("#workshop .ws-note-toggle").click();
      page.win.Editor.workshop.flip("places/square.md");
      await wait();
      d.querySelector("#workshop .ws-add-pin").click();
      [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("Leads to")).click();
      [...d.querySelectorAll('#workshop .ws-pin[data-coach="pin:leads-to"] .ws-blank')].pop().click();
      await wait();
      noNull("picker with few names");
      above(".ws-picker[open]");
      d.querySelector(".ws-picker .ws-sheet-head button").click();
      page.win.Editor.workshop.profile.unlockAll(page.win.Editor.workshop.tools.all());
      d.querySelector("#workshop .ws-add-pin").click();
      [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("Locked until")).click();
      noNull("a new lock");
      page.win.Editor.workshop.profile.startOver();
      page.win.Editor.workshop.flip("items/candle-stub.md");
      d.querySelector("#workshop .ws-back").click();
      await wait(100);
      const card = d.querySelector('#workshop .board .ws-card[data-id="items/candle-stub.md"]').getBoundingClientRect();
      const viewport = d.querySelector("#workshop .ws-viewport").getBoundingClientRect();
      assert(card.top >= viewport.top && card.bottom <= viewport.bottom && card.left >= 0 && card.right <= 360, `the card is on screen: ${Math.round(card.left)},${Math.round(card.top)} in ${Math.round(viewport.top)}–${Math.round(viewport.bottom)}`);
      d.querySelector('#workshop .board .ws-card[data-id="items/candle-stub.md"] .ws-card-button').click();
      equal(page.win.Editor.workshop.state.sheet?.path, "items/candle-stub.md", "and it opens again");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("from 1024 px a card opens beside the board, which stays visible", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      ws(page).flip("items/bread.md");
      await wait();
      const sheet = page.doc.querySelector("#workshop .ws-sheet").getBoundingClientRect();
      const board = page.doc.querySelector("#workshop .ws-viewport").getBoundingClientRect();
      assert(sheet.width <= 430 && sheet.left > 800, `the sheet is at the side: ${Math.round(sheet.left)} + ${Math.round(sheet.width)}`);
      assert(board.width > 1000, "the board is still there");
    } finally { page.remove(); }
  });

  test("an edit in Workshop mode shows in the advanced editor with undo, and back again", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const app = page.win.Editor.app;
      ws(page).flip("items/bread.md");
      await wait();
      const amount = page.doc.querySelector('#workshop .ws-pin[data-coach="pin:when-used"] .ws-blank-number');
      amount.value = "4";
      amount.dispatchEvent(new page.win.Event("change"));
      await wait(350);
      assert(app.documents().get("items/bread.md").meta["on-use"][0].stats.food === 4, "the file says +4 Food");
      app.showMode("advanced");
      await wait();
      assert(!page.doc.getElementById("work").hidden, "the advanced editor is shown");
      assert(!page.doc.getElementById("undo").disabled, "undo is there");
      equal(app.current(), "items/bread.md", "at the same document");
      page.doc.getElementById("undo").click();
      await wait(350);
      equal(app.documents().get("items/bread.md").meta["on-use"][0].stats.food, 3, "undone in the advanced editor");
      app.showMode("workshop");
      await wait();
      assert(!page.doc.getElementById("workshop").hidden, "back in Workshop mode");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("the picker shows where bread is used before it is chosen", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/gate.md");
      await wait();
      page.doc.querySelector("#workshop .ws-add-pin").click();
      [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("Player can")).click();
      await wait();
      const pins = [...page.doc.querySelectorAll('#workshop .ws-pin[data-coach="pin:player-can"]')];
      const draft = pins[pins.length - 1];
      draft.querySelector('[data-coach="add-result"]').click();
      const give = [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("Give"));
      assert(give, "Give is offered once giving is unlocked");
      give.click();
      await wait();
      draft.querySelector(".ws-line .ws-blank").click();
      await wait();
      const row = [...page.doc.querySelectorAll(".ws-picker .ws-choices > li")].find((li) => li.querySelector(".ws-choice").textContent === "Bread");
      assert(row, "bread is listed");
      assert(/Used in [1-9]/.test(row.querySelector(".ws-uses-toggle").textContent), row.querySelector(".ws-uses-toggle").textContent);
      row.querySelector(".ws-uses-toggle").click();
      assert(row.querySelector(".ws-uses").textContent.includes("Given in Market"), row.querySelector(".ws-uses").textContent);
      page.doc.querySelector(".ws-picker .ws-sheet-head button").click();
    } finally { page.remove(); }
  });

  test("a pin on a header with # comments asks first; saying no keeps the header", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const app = page.win.Editor.app;
      const before = Editor.writeDocument(app.documents().get("places/village.md"));
      let asked = 0;
      page.win.confirm = () => { asked++; return false; };
      ws(page).flip("places/village.md");
      await wait();
      page.doc.querySelector('#workshop .ws-pin[data-coach="pin:leads-to"] .ws-x').click();
      await wait(350);
      assert(asked >= 1, "asked about the comments");
      equal(page.win.Editor.writeDocument(app.documents().get("places/village.md")), before, "the header is as it was");
    } finally { page.remove(); }
  });

  test("the game card's title can be changed, and the board shows the new title", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).flip("game.md");
      await wait();
      const name = d.querySelector("#workshop .ws-name");
      assert(name, "the title box is on the card");
      name.focus();
      name.value = "A New Title";
      name.dispatchEvent(new page.win.Event("input", { bubbles: true }));
      await wait(450);
      equal(app.documents().get("game.md").meta.title, "A New Title");
      assert(page.win.Editor.writeDocument(app.documents().get("game.md")).includes("title: A New Title"), "written to the file");
      equal(d.querySelector("#workshop .ws-name")?.value, "A New Title", "the box keeps what was typed");
      assert(app.documents().get("game.md").body.trim().startsWith("# A New Title"), "the heading the player reads follows the title");
      assert(d.querySelector("#workshop .ws-text").value.startsWith("# A New Title"), "and the text box shows it");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("the ⋯ menu shows above an open card, with a View section: Workshop board, Workshop stack, Advanced editor", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc;
      ws(page).flip("places/market.md");
      await wait();
      d.querySelector("#workshop .ws-more-toggle").click();
      const views = d.querySelector('#workshop .ws-more [role="group"][aria-labelledby="ws-more-views"]');
      assert(views, "a View group");
      equal(d.getElementById("ws-more-views").textContent, "View");
      equal([...views.querySelectorAll("button")].map((b) => b.textContent), ["🧷 Workshop board", "☰ Workshop stack", "Advanced editor"]);
      for (const b of d.querySelectorAll("#workshop .ws-more button")) {
        const box = b.getBoundingClientRect();
        if (box.bottom > 640) continue;
        const hit = d.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        assert(hit === b || b.contains(hit), `"${b.textContent}" is on top, not under the card (found ${hit?.className})`);
      }
      [...views.querySelectorAll("button")].find((b) => b.dataset.view === "stack").click();
      equal(ws(page).profile.get().view, "stack");
      d.querySelector("#workshop .ws-more-toggle").click();
      equal(views.querySelector('[aria-pressed="true"]')?.dataset.view, "stack", "the view in use is marked");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("at 360 px the Badges sheet shows each milestone ladder as one row, with its count, next step and steps", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc;
      d.querySelector("#workshop .ws-more-toggle").click();
      [...d.querySelectorAll("#workshop .ws-more button")].find((b) => b.textContent.includes("Badges")).click();
      const rows = [...d.querySelectorAll("#workshop .ws-ladders > li")];
      equal(rows.length, ws(page).badges.ladders.length, "one row a ladder");
      const places = rows.find((row) => row.textContent.includes("reachable places"));
      assert(/This game: \d+ reachable places\. Next at /.test(places.textContent), places.textContent);
      equal(places.querySelectorAll(".ws-steps li").length, 13);
      assert(places.querySelector(".ws-steps li").textContent.includes("10"), "the first step is 10");
      assert(d.documentElement.scrollWidth <= 360, `page is ${d.documentElement.scrollWidth} px wide`);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("opening another card starts it at the top, the sheet and its text", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc;
      ws(page).flip("places/market.md");
      await wait();
      const sheet = d.querySelector("#workshop .ws-sheet");
      sheet.scrollTop = 400;
      assert(sheet.scrollTop > 0, "the market card scrolls");
      ws(page).flip("places/village.md");
      await wait();
      equal(sheet.scrollTop, 0, "the sheet is at the top");
      equal(d.querySelector("#workshop .ws-text").scrollTop, 0, "the text is at the top");
    } finally { page.remove(); }
  });

  test("with the dice tool, \"coin + 1 < 1d12 - 1\" is built by tapping on Buy bread's condition", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const check = () => d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"] .ws-check');
      const sides = () => check().querySelectorAll(".ws-amount");
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith(label)).click();
      const type = (node, text) => { node.value = text; node.dispatchEvent(new page.win.Event("change", { bubbles: true })); };
      sides()[0].querySelector(".ws-add-term").click();
      choose("+ a number");
      await wait();
      equal(app.documents().get("places/market.md").meta.actions[0].if, "coin + 1 >= 1", "left: coin + 1");
      sides()[1].querySelector(".ws-add-term").click();
      choose("Change it to a dice roll");
      await wait();
      type(sides()[1].querySelector('[aria-label="Sides on each die"]'), "12");
      await wait();
      sides()[1].querySelector(".ws-add-term").click();
      choose("+ a number");
      await wait();
      sides()[1].querySelector(".ws-sign").click();
      await wait();
      const op = check().querySelector(".ws-op");
      op.value = "<";
      op.dispatchEvent(new page.win.Event("change", { bubbles: true }));
      await wait(450);
      equal(app.documents().get("places/market.md").meta.actions[0].if, "coin + 1 < 1d12 - 1");
      assert(!d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"] .ws-pin.advanced'), "still a pin, not Advanced");
      sides()[1].querySelector(".ws-add-term").click();
      [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent === "Remove 1").click();
      await wait(450);
      equal(app.documents().get("places/market.md").meta.actions[0].if, "coin + 1 < 1d12", "a part removed from the ± menu");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("flipping every card and saving rewrites nothing (SC-005)", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const app = page.win.Editor.app;
      for (const path of [...app.documents().keys()]) { ws(page).flip(path); await wait(5); }
      await wait(350);
      equal([...app.documents().keys()].filter((path) => app.isDirty(path)), []);
      assert(!app.inWorkshop() || !page.win.Editor.history.canUndo, "nothing to undo");
    } finally { page.remove(); }
  });

  test("SC-004: at 200 documents a pin edit reaches the board, the meter and the note within 1 s", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const files = [{ path: "game.md", text: "---\ntitle: Big\nstart: p0\n---\nBig.\n" }];
      for (let i = 0; i < 150; i++) files.push({ path: `places/p${i}.md`, text: `---\ntype: location\nadjacent: p${(i + 1) % 150}\n---\nPlace ${i}.\n` });
      for (let i = 0; i < 49; i++) files.push({ path: `items/i${i}.md`, text: "---\ntype: item\n---\nA thing.\n" });
      page.win.Editor.load(files, null);
      await wait(400);
      ws(page).flip("places/p0.md");
      await wait();
      const started = performance.now();
      page.doc.querySelector("#workshop .ws-add-pin").click();
      [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("A one-way")).click();
      const blank = [...page.doc.querySelectorAll('#workshop .ws-pin[data-coach="pin:one-way"] .ws-blank')].pop();
      blank.click();
      await wait();
      [...page.doc.querySelectorAll(".ws-picker .ws-choice")].find((b) => b.textContent === "P42").click();
      for (let i = 0; i < 40 && !page.win.Editor.app.documents().get("places/p0.md").meta.exits; i++) await wait(25);
      const meter = page.doc.querySelector("#workshop .ws-meter")?.textContent;
      const took = performance.now() - started;
      console.log(`a pin edit at 200 documents: ${took.toFixed(0)} ms`);
      equal(page.win.Editor.app.documents().get("places/p0.md").meta.exits, "p42");
      assert(meter && meter.includes("%"), "the meter is drawn");
      assert(took < 1000, `took ${took.toFixed(0)} ms`);
    } finally { page.remove(); }
  });
})();
