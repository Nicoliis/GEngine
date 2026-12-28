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

  test("at 360 × 640: no sideways scroll on the board, the stack, a card, the picker, more tools and the profile", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const wide = () => page.doc.documentElement.scrollWidth <= 360;
      assert(wide(), `board: page is ${page.doc.documentElement.scrollWidth} px wide`);
      ws(page).profile.update((p) => { p.view = "stack"; });
      ws(page).refresh();
      assert(wide(), "stack: no sideways scroll");
      ws(page).flip("places/market.md");
      await wait();
      assert(wide(), "card: no sideways scroll");
      page.doc.querySelector('#workshop .ws-pin[data-coach="pin:player-can"] .ws-blank').click();
      await wait();
      assert(wide(), "picker: no sideways scroll");
      page.doc.querySelector(".ws-picker .ws-sheet-head button").click();
      page.doc.querySelector("#workshop .ws-add-pin").click();
      [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("More tools")).click();
      await wait();
      assert(wide(), "more tools: no sideways scroll");
      page.doc.querySelector("#workshop .ws-more-toggle").click();
      [...page.doc.querySelectorAll("#workshop .ws-more button")].find((b) => b.textContent === "Your profile").click();
      assert(wide(), "profile: no sideways scroll");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("on the board, a string with an arrowhead ends at the edge of the card it points to, never under it", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const board = page.doc.querySelector("#workshop .board");
      const cards = [...board.querySelectorAll(".ws-card")].map((card) => ({ left: card.offsetLeft, top: card.offsetTop, right: card.offsetLeft + card.offsetWidth, bottom: card.offsetTop + card.offsetHeight }));
      const arrows = [...board.querySelectorAll(".ws-strings path[marker-end]")];
      assert(arrows.length > 0, "game-example has one-way strings");
      const ends = (path) => path.getAttribute("d").match(/-?[\d.]+/g).map(Number);
      const under = arrows.filter((path) => {
        const [x, y] = ends(path).slice(-2);
        return cards.some((c) => x > c.left + 1 && x < c.right - 1 && y > c.top + 1 && y < c.bottom - 1);
      });
      equal(under.map((path) => path.getAttribute("d")), [], "no arrowhead hidden under a card");
      const near = arrows.filter((path) => {
        const [x, y] = ends(path).slice(-2);
        return cards.some((c) => x >= c.left - 5 && x <= c.right + 5 && y >= c.top - 5 && y <= c.bottom + 5);
      });
      equal(near.length, arrows.length, "each arrowhead touches a card");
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

  test("following quest 1: the note never changes with the files; Done ✔ is the author's call, never checked; then Next quest", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      app.newGame({ workshop: true });
      await wait(400);
      const note = () => d.querySelector("#workshop .ws-note").textContent;
      const click = (label) => [...d.querySelectorAll("#workshop .ws-note button")].find((b) => b.textContent === label).click();
      const type = (node, text) => { node.value = text; node.dispatchEvent(new page.win.Event("input", { bubbles: true })); };
      click("Start");
      d.querySelector('#workshop .board .ws-card[data-coach="card:game"] .ws-card-button').click();
      await wait();
      click("Next step →");
      type(d.querySelector("#workshop .ws-name"), "The Last Lamp");
      click("Next step →");
      type(d.querySelector("#workshop .ws-text"), "");
      await wait(450);
      const before = note();
      assert(before.includes("Step 3 of 3") && !before.includes("✔ Done"), `the files changed nothing on the note: ${before}`);
      assert(!ws(page).profile.get().questsDone.includes("q1-first-page"), "nor recorded anything");
      click("Done ✔");
      assert(!note().includes("Not yet"), `no check of the files: ${note()}`);
      assert(note().includes("✔ Done") && note().includes("Name your game"), `Done ✔ completes it, even before the game does it all: ${note()}`);
      assert(d.querySelector('#workshop [data-coach="try-it"]'), "Try it is offered");
      assert(ws(page).profile.get().questsDone.includes("q1-first-page"), "recorded");
      assert(before.includes("Step 3 of 3"), "it was on step 3");
      click("Next quest →");
      assert(note().includes("Quest 2 of") && note().includes("Start"), `Next quest shows quest 2: ${note()}`);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("the quest log, beside Badges: every quest of the chapter and the teaching quests, done, ready, skipped or not yet", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      app.newGame({ workshop: true });
      await wait(400);
      d.querySelector("#workshop .ws-more-toggle").click();
      const labels = [...d.querySelectorAll("#workshop .ws-more button")].map((b) => b.textContent);
      equal(labels.indexOf("🏅 Badges") - labels.indexOf("📜 Quests"), 1, `Quests beside Badges: ${labels}`);
      [...d.querySelectorAll("#workshop .ws-more button")].find((b) => b.textContent === "📜 Quests").click();
      const log = () => d.querySelector("#workshop .ws-quest-log");
      const rows = () => [...log().querySelectorAll(".ws-badges > li")];
      equal(rows().length, ws(page).quests.chapter.length + ws(page).quests.teaching.length);
      assert(log().textContent.includes("First chapter: 0 of 8 done"), log().textContent);
      assert(rows()[0].textContent.includes("Quest 1 · The game card") && rows()[0].textContent.includes("Not yet."), rows()[0].textContent);
      /* The game does quest 1 now: the log says it is ready for Done ✔; Open it follows it on the note. */
      app.together(["game.md"], () => { const g = app.documents().get("game.md"); g.meta.title = "The Last Lamp"; g.body = "Tonight."; });
      await wait(450);
      d.querySelector("#workshop .ws-more-toggle").click();
      [...d.querySelectorAll("#workshop .ws-more button")].find((b) => b.textContent === "📜 Quests").click();
      assert(rows()[0].textContent.includes("press Done ✔"), rows()[0].textContent);
      [...rows()[0].querySelectorAll("button")].find((b) => b.textContent === "Open it").click();
      const note = () => d.querySelector("#workshop .ws-note").textContent;
      assert(note().includes("Quest 1 of") && note().includes("Step 1 of 3"), note());
      equal(page.errors, []);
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
      const press = (label) => [...d.querySelectorAll("#workshop .ws-note button")].find((b) => b.textContent === label).click();
      press("Start");
      press("Next step →");
      press("Next step →");
      press("Done ✔");
      assert(d.querySelector("#workshop .ws-note").textContent.includes("✔ Done"), `quest 1 stamped: ${d.querySelector("#workshop .ws-note").textContent}`);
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
      assert(!ws(page).profile.get().questsDone.includes("q2-somewhere-to-stand"), "quest 2 waits for Done ✔");
      press("Next quest →");
      press("Start");
      press("Next step →");
      press("Next step →");
      press("Done ✔");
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
      assert(said().includes("Step 1 of 3"), `the files do not move the steps on: ${said()}`);
      above("#workshop .ws-sheet");
      click("Next step →");
      assert(said().includes("Step 2 of 3") && said().includes("Write what it looks like"), `Next shows the next step: ${said()}`);
      click("Next step →");
      assert(said().includes("Step 3 of 3") && said().includes("Open a place"), `and the one after: ${said()}`);
      click("← Back");
      assert(said().includes("Step 2 of 3"), `Back shows the step before: ${said()}`);
      const text = d.querySelector("#workshop .ws-text");
      text.value = "A finger of tallow.";
      text.dispatchEvent(new page.win.Event("input", { bubbles: true }));
      await wait(450);
      assert(said().includes("Step 2 of 3"), `writing does not move it either: ${said()}`);
      click("Next step →");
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
      const give = [...page.doc.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith("± An item"));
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

  test("with the dice tool, \"coin + 1 < 1d12 - 1\" is built by tapping, in an \"Only if… otherwise\" result of Buy bread, never in its own condition", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const pin = () => d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"]');
      const labels = () => [...d.querySelectorAll("#workshop .ws-menu button")].map((b) => b.textContent);
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith(label)).click();
      const type = (node, text) => { node.value = text; node.dispatchEvent(new page.win.Event("change", { bubbles: true })); };
      const action = () => app.documents().get("places/market.md").meta.actions[0];

      /* The action's own "only if" is read every time the screen is drawn: sums yes, dice no. */
      pin().querySelector(":scope > .ws-pin-text > .ws-condition .ws-add-term").click();
      assert(labels().includes("+ a number"), "a number can be added");
      assert(!labels().some((l) => /dice/.test(l)), `no dice there: ${labels()}`);
      d.querySelector("#workshop .ws-menu .ws-menu-close").click();

      /* The branch result: checked once, when the action is done. */
      pin().querySelector(':scope > .ws-pin-text > .ws-results > [data-coach="add-result"]').click();
      choose("Only if… otherwise");
      await wait();
      const step = () => pin().querySelector(".ws-branch");
      assert(step(), "a branch row");
      step().querySelector(".ws-condition .ws-add").click();
      choose("Compare stats, sums or dice rolls");
      await wait();
      const sides = () => step().querySelectorAll(".ws-amount");
      sides()[0].querySelector(".ws-blank").click();
      await wait();
      const coin = [...d.querySelectorAll(".ws-picker button")].find((b) => /coin/i.test(b.textContent) && !/new/i.test(b.textContent));
      assert(coin, "coin in the picker");
      coin.click();
      await wait();
      sides()[0].querySelector(".ws-add-term").click();
      choose("+ a number");
      await wait();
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
      const op = step().querySelector(".ws-op");
      op.value = "<";
      op.dispatchEvent(new page.win.Event("change", { bubbles: true }));
      await wait();
      const [then] = step().querySelectorAll(".ws-branch-side .ws-results");
      then.querySelector(".ws-add").click();
      choose("Tell the player");
      await wait();
      type(step().querySelector(".ws-branch-side .ws-results textarea"), "The baker winks.");
      await wait(450);
      equal(action().if, "coin >= 1", "the action's own condition is unchanged");
      equal(action().do[2], { if: "coin + 1 < 1d12 - 1", then: [{ say: "The baker winks." }] });
      assert(!pin().querySelector(".ws-pin.advanced"), "still a pin, not Advanced");
      equal(d.getElementById("show-problems").textContent.trim(), "⚠ 0", "no problem: dice are rolled in a result");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("☰ moves Buy bread's results into an \"Only if… otherwise\" and out again; ± lines switch give/take and + / − / =; the pin's ✕ takes no column", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const pin = () => d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"]');
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith(label)).click();
      const action = () => app.documents().get("places/market.md").meta.actions[0];
      const top = () => [...pin().querySelectorAll(":scope > .ws-pin-text > .ws-results > .ws-lines > .ws-line")];

      assert(pin().querySelector(":scope > .ws-pin-text > .ws-pin-x"), "the pin's ✕ is in its sentence");
      assert(!pin().querySelector(":scope > .ws-x"), "not in a column of its own");

      /* The stat line: Coin − 1; switched to = it keeps its number, then back. */
      const coinRow = top()[0];
      equal([...coinRow.querySelectorAll(".ws-seg")].map((b) => b.getAttribute("aria-label")), ["Add", "Take away", "Set to"]);
      equal(coinRow.querySelector('.ws-seg[aria-pressed="true"]').textContent, "−");
      coinRow.querySelector('.ws-seg[aria-label="Set to"]').click();
      await wait(450);
      equal(action().do[0], { set: { coin: 1 } }, "= keeps the number");
      top()[0].querySelector('.ws-seg[aria-label="Take away"]').click();
      await wait(450);
      equal(action().do[0], { stats: { coin: -1 } });
      /* The item line: Give, switched to Take. */
      const breadRow = top()[1];
      equal([...breadRow.querySelectorAll(".ws-seg")].map((b) => b.textContent), ["Give", "Take"]);

      /* A branch, then both results moved into its "then" with the ☰ menu, keeping what they say. */
      pin().querySelector(':scope > .ws-pin-text > .ws-results > [data-coach="add-result"]').click();
      choose("Only if… otherwise");
      await wait();
      const branch = () => pin().querySelector(".ws-branch");
      branch().querySelector('[data-coach="add-check"]').click();
      choose("Carries an item");
      await wait();
      branch().querySelector(".ws-check .ws-blank").click();
      await wait();
      [...d.querySelectorAll(".ws-picker button")].find((b) => b.textContent.trim() === "Bread").click();
      await wait(450);
      equal(action().do[2], { if: "has(bread)" }, "the branch is saved once it checks something");
      for (let n = 0; n < 2; n++) {
        top()[0].querySelector(".ws-drag").click();
        choose('Into "then"');
        await wait(450);
      }
      equal(action().do, [{ if: "has(bread)", then: [{ stats: { coin: -1 } }, { gain: "bread" }] }]);
      /* And one of them out again, below the branch. */
      branch().querySelector('.ws-branch-side .ws-line .ws-drag').click();
      equal([...d.querySelectorAll("#workshop .ws-menu button")].map((b) => b.textContent).slice(0, 4), ["Move down", 'To "otherwise"', "Out of the branch, above it", "Out of the branch, below it"]);
      choose("Out of the branch, below it");
      await wait(450);
      equal(action().do, [{ if: "has(bread)", then: [{ gain: "bread" }] }, { stats: { coin: -1 } }]);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("dragging ☰ moves a result: Give bread dropped above Coin − 1", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const rows = [...d.querySelectorAll('#workshop .ws-pin[data-coach="pin:player-can"] > .ws-pin-text > .ws-results > .ws-lines > .ws-line')];
      rows[0].scrollIntoView({ block: "center" });
      const handle = rows[1].querySelector(".ws-drag"), from = handle.getBoundingClientRect(), to = rows[0].getBoundingClientRect();
      const fire = (type, x, y) => handle.dispatchEvent(new page.win.PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
      fire("pointerdown", from.x + 5, from.y + 5);
      fire("pointermove", to.x + 40, to.y + 8);
      fire("pointermove", to.x + 40, to.y + 4);
      assert(rows[0].classList.contains("ws-drop-before"), "the drop place is shown");
      fire("pointerup", to.x + 40, to.y + 4);
      await wait(450);
      equal(app.documents().get("places/market.md").meta.actions[0].do, [{ gain: "bread" }, { stats: { coin: -1 } }]);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("a branch's check keeps working when a save does not happen (the # comments question answered No)", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      app.documents().get("places/market.md").head = "# a comment\ntype: location";
      page.win.confirm = () => false;
      ws(page).flip("places/market.md");
      await wait();
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((x) => x.textContent.startsWith(label)).click();
      const pin = () => d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"]');
      pin().querySelector(':scope > .ws-pin-text > .ws-results > [data-coach="add-result"]').click();
      choose("Only if… otherwise");
      await wait();
      pin().querySelector('.ws-branch [data-coach="add-check"]').click();
      choose("Compare");
      await wait();
      pin().querySelector(".ws-branch .ws-amount .ws-blank").click();
      await wait();
      [...d.querySelectorAll(".ws-picker button")].find((b) => /coin/i.test(b.textContent) && !/new/i.test(b.textContent)).click();
      await wait(300);
      equal(page.errors, [], "no error after choosing the stat");
      equal(app.documents().get("places/market.md").meta.actions[0].do.length, 2, "nothing written: the author said No");
    } finally { page.remove(); }
  });

  test("at 360 px \"Tell the player\" is on one line with ☰ ✕, and its text box on the next, full width", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const pin = [...d.querySelectorAll('#workshop .ws-pin[data-coach="pin:player-can"]')][1];
      const row = [...pin.querySelectorAll(".ws-line")].find((li) => li.querySelector("textarea"));
      const word = row.querySelector(".ws-word").getBoundingClientRect(), box = row.querySelector("textarea").getBoundingClientRect();
      const tools = row.querySelector(".ws-line-tools").getBoundingClientRect(), line = row.getBoundingClientRect();
      assert(box.top >= word.bottom - 1, "the text box is under the word");
      assert(Math.abs(tools.top - word.top) < 24, "☰ ✕ beside the word");
      assert(box.width > line.width * 0.85, `the text box takes the width: ${Math.round(box.width)} of ${Math.round(line.width)}`);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("the word between checks is a button: and, or, xor, nand, nor, written as the engine reads it", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("places/market.md");
      await wait();
      const pin = () => d.querySelector('#workshop .ws-pin[data-coach="pin:player-can"]');
      const condition = () => pin().querySelector(":scope > .ws-pin-text > .ws-condition");
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.querySelector("strong")?.textContent === label || b.textContent.startsWith(label)).click();
      const action = () => app.documents().get("places/market.md").meta.actions[0];
      condition().querySelector('[data-coach="add-check"]').click();
      choose("Carries an item");
      await wait();
      condition().querySelectorAll(".ws-check")[1].querySelector(".ws-blank").click();
      await wait();
      [...d.querySelectorAll(".ws-picker button")].find((b) => b.textContent.trim() === "Bread").click();
      await wait(450);
      equal(action().if, "coin >= 1 and has(bread)");
      condition().querySelector(".ws-and").click();
      equal([...d.querySelectorAll("#workshop .ws-menu strong")].map((n) => n.textContent), ["and", "or", "xor", "nand", "nor"]);
      choose("or");
      await wait(450);
      equal(action().if, "coin >= 1 or has(bread)");
      equal(condition().querySelector(".ws-and").textContent, "or");
      condition().querySelector(".ws-and").click();
      choose("xor");
      await wait(450);
      equal(action().if, "coin >= 1 xor has(bread)");
      assert(!pin().querySelector(".ws-pin.advanced"), "still a pin");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("play test: going somewhere new starts the text and the actions from the top", async () => {
    const page = await editorPage({ width: 1280, height: 900 });
    try {
      await page.win.Editor.app.play();
      const frame = page.doc.querySelector("#test-frame iframe");
      const game = frame.contentWindow, gd = frame.contentDocument;
      for (let i = 0; i < 40 && !gd.querySelector(".reading [data-scroll]"); i++) await wait();
      const boxes = () => [...gd.querySelectorAll(".reading [data-scroll], .dock [data-scroll]")];
      const run = () => game.Engine.session.run;
      const exit = () => run().options().findIndex((o) => o.kind === "exit" && o.enabled) + 1;
      /* Play on until there are places to go, so the actions column shows. */
      for (let i = 0; i < 6 && !(exit() && boxes().length === 2 && boxes()[1].clientHeight > 0); i++) {
        await game.Engine.do.take(run().options().findIndex((o) => o.enabled) + 1);
        await wait(80);
      }
      equal(boxes().length, 2, "the text and the actions");
      for (const box of boxes()) { box.style.paddingBottom = "3000px"; box.scrollTop = 400; }
      assert(boxes().every((box) => box.scrollTop > 0), `both scrolled down: ${boxes().map((b) => `${b.scrollTop}/${b.scrollHeight}/${b.clientHeight}`)}`);
      const n = exit();
      assert(n > 0, "an exit to take");
      await game.Engine.do.take(n);
      await wait(100);
      equal(boxes().map((box) => box.scrollTop), [0, 0], "both back at the top");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("play test at 360 × 640: Author view, New run and Close game sit behind ⋯ in the top strip", async () => {
    const page = await editorPage({ width: 360, height: 640 });
    try {
      await page.win.Editor.app.play();
      const frame = page.doc.querySelector("#test-frame iframe");
      const game = frame.contentWindow, gd = frame.contentDocument;
      for (let i = 0; i < 40 && !gd.querySelector('[data-element="masthead"] summary'); i++) await wait();
      const strip = gd.querySelector('[data-element="masthead"]');
      const more = strip.querySelector("details.more");
      equal(strip.querySelector("summary").getAttribute("aria-label"), "Menu");
      assert(!more.open, "closed at first");
      equal([...strip.querySelectorAll("button")].filter((b) => b.checkVisibility()).length, 0, "no buttons showing in the strip itself");
      strip.querySelector("summary").click();
      assert(more.open, "open");
      equal([...more.querySelectorAll("button")].map((b) => b.textContent), ["Author view", "New run", "Close game"]);
      const menu = more.querySelector(".menu").getBoundingClientRect();
      assert(menu.left >= 0 && menu.right <= gd.documentElement.clientWidth + 1, "the menu fits the screen");
      more.querySelector('[data-do="author"]').click();
      await wait(80);
      assert(game.Engine.session.author, "author view on");
      /* Author view draws the screen again: look the strip up afresh. */
      const now = () => gd.querySelector('[data-element="masthead"]');
      assert(!now().querySelector("details.more").open, "closed after a choice");
      now().querySelector("summary").click();
      assert(now().querySelector("details.more").open, "open again");
      now().querySelector("summary").dispatchEvent(new game.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      assert(!now().querySelector("details.more").open, "Escape closes it");
      now().querySelector("summary").click();
      gd.querySelector(".reading").click();
      assert(!now().querySelector("details.more").open, "a tap outside closes it");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("on a PC, dragging the board selects no text, there or where the mouse goes; after it, text can be selected again", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      const d = page.doc, win = page.win;
      const viewport = d.querySelector("#workshop .ws-viewport");
      equal(win.getComputedStyle(viewport).userSelect, "none", "the board itself is not selectable");
      const note = d.querySelector("#workshop .ws-note");
      const range = d.createRange(); range.selectNodeContents(note); d.getSelection().addRange(range);
      const box = viewport.getBoundingClientRect(), x = box.left + 20, y = box.bottom - 20;
      const fire = (type, dx = 0) => viewport.dispatchEvent(new win.PointerEvent(type, { bubbles: true, clientX: x + dx, clientY: y, pointerId: 1, pointerType: "mouse" }));
      fire("pointerdown");
      const tryToSelect = () => { const e = new win.Event("selectstart", { bubbles: true, cancelable: true }); note.dispatchEvent(e); return e.defaultPrevented; };
      assert(tryToSelect(), "no selection starts over the note while the board is held");
      fire("pointermove", 30);
      equal(d.getSelection().rangeCount, 0, "what the press began to select is dropped");
      fire("pointerup", 30);
      assert(!tryToSelect(), "after letting go, text can be selected");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("the game card: \"When play begins\" sets a value and gives an item; with every tool unlocked, no More tools…", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      ws(page).profile.unlockAll(ws(page).tools.all());
      ws(page).flip("game.md");
      await wait();
      const choose = (label) => [...d.querySelectorAll("#workshop .ws-menu button")].find((b) => b.textContent.startsWith(label)).click();
      const labels = () => [...d.querySelectorAll("#workshop .ws-menu button")].map((b) => b.textContent);
      d.querySelector("#workshop .ws-add-pin").click();
      assert(!labels().some((l) => l.startsWith("More tools")), `no More tools…: ${labels()}`);
      choose("When play begins:");
      await wait();
      const pin = () => d.querySelector('#workshop .ws-pin[data-coach="pin:on-start"]');
      const results = () => pin().querySelector(":scope > .ws-pin-text > .ws-results");
      results().querySelector(':scope > [data-coach="add-result"]').click();
      assert(!labels().some((l) => l.startsWith("More tools")), "none among the results either");
      choose("± An item");
      await wait();
      results().querySelector(".ws-line .ws-blank").click();
      await wait();
      [...d.querySelectorAll(".ws-picker button")].find((b) => b.textContent.trim() === "Bread").click();
      await wait(450);
      results().querySelector(':scope > [data-coach="add-result"]').click();
      choose("± A stat");
      await wait();
      const row = results().querySelectorAll(".ws-line")[1];
      row.querySelector('.ws-seg[aria-label="Set to"]').click();
      await wait();
      results().querySelectorAll(".ws-line")[1].querySelector(".ws-blank").click();
      await wait();
      [...d.querySelectorAll(".ws-picker button")].find((b) => /coin/i.test(b.textContent) && !/new/i.test(b.textContent)).click();
      await wait();
      const value = results().querySelectorAll(".ws-line")[1].querySelector('[aria-label="Value"]');
      value.value = "5"; value.dispatchEvent(new page.win.Event("change", { bubbles: true }));
      await wait(450);
      equal(app.documents().get("game.md").meta["on-start"], [{ gain: "bread" }, { set: { coin: 5 } }]);
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("New game from the welcome screen, with Workshop mode used last, starts from the game card alone (quest 1 first)", async () => {
    const page = await editorPage({ width: 1280, height: 800, mode: "workshop" });
    try {
      page.win.confirm = () => true;
      page.doc.getElementById("new-game").click();
      await wait(100);
      equal([...page.win.Editor.app.documents().keys()], ["game.md"]);
      equal(ws(page).quests.current(ws(page).facts(page.win.Editor.refs, page.win.Editor.app.library(), []), ws(page).profile.get()).id.slice(0, 2), "q1");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("Save ZIP is named after the game: the title changed on the game card changes the file name", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const d = page.doc, app = page.win.Editor.app;
      app.newGame({ workshop: true });
      await wait(400);
      equal(app.zipName(), "game.zip", "an untitled game");
      ws(page).flip("game.md");
      await wait();
      const name = d.querySelector("#workshop .ws-name");
      name.value = "The Last Lamp: Night?";
      name.dispatchEvent(new page.win.Event("input", { bubbles: true }));
      await wait(450);
      equal(app.documents().get("game.md").meta.title, "The Last Lamp: Night?");
      equal(app.zipName(), "the-last-lamp-night.zip", "no characters a file name cannot hold");
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  test("Save ZIP in the Workshop top bar downloads the whole game, with a table in it", async () => {
    const page = await editorPage({ width: 360, height: 640, mode: "workshop" });
    try {
      const win = page.win, app = win.Editor.app;
      app.documents().set("tables/loot.md", win.Editor.readDocument("---\ntype: table\nentries:\n  - pick: bread\n    weight: 3\n  - nothing: true\n---\n"));
      win.Editor.changed();
      await wait(450);
      const made = [];
      const clicked = [];
      const createObjectURL = win.URL.createObjectURL;
      win.URL.createObjectURL = (blob) => { made.push(blob); return "blob:test"; };
      const click = win.HTMLAnchorElement.prototype.click;
      win.HTMLAnchorElement.prototype.click = function () { clicked.push({ name: this.getAttribute("download"), href: this.getAttribute("href"), inPage: this.isConnected && this.ownerDocument === page.doc }); };
      try {
        [...page.doc.querySelectorAll("#workshop .ws-top button")].find((b) => b.textContent.includes("Save ZIP")).click();
        await wait(300);
      } finally { win.URL.createObjectURL = createObjectURL; win.HTMLAnchorElement.prototype.click = click; }
      const message = page.doc.getElementById("message").textContent;
      equal(clicked.map((c) => c.name), [app.zipName()], `a download link was clicked; message: "${message}"`);
      equal(clicked[0]?.href, "blob:test");
      equal(clicked[0]?.inPage, true, "the link clicked is part of the page (a link of the template's inert document does nothing)");
      assert(made[0]?.size > 1000, `the ZIP holds the game: ${made[0]?.size} bytes`);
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
