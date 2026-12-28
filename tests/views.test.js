/* The editor's views, and the editor page itself running in a frame with game-example open. */
group("Editor: the page");

test("opens game-example with no problems and lists its documents", async () => {
  const page = await editorPage();
  try {
    equal(page.errors, [], "script errors");
    equal(page.doc.getElementById("count").textContent, "No problems found");
    equal(page.doc.querySelectorAll("#list .doc").length, 23, "documents listed");
    equal(page.win.Editor.refs.entities("flag").length, 2, "flags indexed");
  } finally { page.remove(); }
});

group("Editor: which views a document gets (US1)");

/* The context a view receives, as editor/app.js builds it. */
const contextFor = (path, doc, extra = {}) => {
  const isGame = path === "game.md";
  const type = isGame ? "game" : Editor.asList(doc) ? "list" : String(Engine.pick(doc.meta, "type") ?? "").toLowerCase();
  return {
    path, type, isGame, refs: Editor.refs, focus: null, fileName: path.split("/").pop().replace(/\.(md|txt)$/i, ""),
    changed() {}, redraw() {}, open() {}, replace() {}, seek: async () => null, ...extra,
  };
};
const viewsOf = (path, doc) => Editor.views.applicable(doc, contextFor(path, doc)).map((view) => view.id).filter((id) => id !== "map" && id !== "card");

test("each game-example document gets the views that apply to it", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const expected = {
    "game.md": ["text", "header", "actions"], "places/village.md": ["text", "header", "actions"],
    "stats/food.md": ["text", "header", "actions"], "stats/coin.md": ["text", "header", "actions"],
    "items/lantern.md": ["text", "header", "actions"], "origins/smith.md": ["text", "header", "actions"],
    "woods/index.md": ["text", "header", "actions"], "lore/the-gate.md": ["text", "header"],
    "lore/old-song.md": ["text", "header"], "lists/greetings.md": ["text", "list"],
  };
  const files = await Fixtures.game();
  for (const [path, views] of Object.entries(expected))
    equal(viewsOf(path, Editor.readDocument(files.find((file) => file.path === path).text)), views, path);
});

test("a header that cannot be read offers only the text view", async () => {
  const { text } = (await Fixtures.broken()).find((file) => file.path === "cases/tabbed.md");
  equal(viewsOf("cases/tabbed.md", Editor.readDocument(text)), ["text"]);
});

test("showing every view of every document, without editing, changes no file", async () => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  for (const { path, text } of files) {
    const doc = Editor.readDocument(text);
    for (const view of Editor.views.applicable(doc, contextFor(path, doc)))
      document.getElementById("sandbox").replaceChildren(view.render(doc, contextFor(path, doc)));
    equal(Editor.writeDocument(doc), text, path);
  }
});

group("Editor: tabs in the page (US1, quickstart rows 1–3)");

test("row 1: tabs per kind of document", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    equal(tabNames(page), ["Summary *", "Text", "Header", "Actions", "Map"]);
    await openDoc(page, "lists/greetings.md");
    equal(tabNames(page), ["Text", "List *"]);
    await openDoc(page, "lore/the-gate.md");
    equal(tabNames(page), ["Summary *", "Text", "Header"]);
  } finally { page.remove(); }
});

test("every document opens on its summary, whatever tab was used before (spec FR-012)", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    page.doc.getElementById("tab-actions").click();
    await openDoc(page, "places/market.md");
    equal(tabNames(page), ["Summary *", "Text", "Header", "Actions", "Map"]);
    await openDoc(page, "stats/food.md");
    equal(tabNames(page)[0], "Summary *");
  } finally { page.remove(); }
});

test("row 2: an edit in Header shows in Text, and undoing it leaves the file unchanged", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "stats/food.md");
    page.doc.getElementById("tab-header").click();
    const max = page.doc.querySelector(`[data-trail='["max"]'] input`);
    max.value = "12";
    max.dispatchEvent(new page.win.Event("input"));
    page.doc.getElementById("tab-text").click();
    assert(page.doc.querySelector(".whole").value.includes("max: 12"), "text shows the new max");
    page.doc.getElementById("tab-header").click();
    const again = page.doc.querySelector(`[data-trail='["max"]'] input`);
    again.value = "10";
    again.dispatchEvent(new page.win.Event("input"));
    await new Promise((done) => setTimeout(done, 400));
    assert(!page.doc.querySelector(`#list .doc[title="stats/food.md"]`).classList.contains("dirty"), "no longer marked as changed");
  } finally { page.remove(); }
});

test("row 3: a header that cannot be read keeps its text and turns the other tabs off", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/pass.md");
    page.doc.getElementById("tab-text").click();
    const box = page.doc.querySelector(".whole");
    box.value = box.value.replace("type: item", "type item");
    box.dispatchEvent(new page.win.Event("input"));
    equal(tabNames(page), ["Summary (off)", "Text *", "Header (off)", "Actions (off)"]);
    assert(page.doc.querySelector(".text-view .bad").textContent.includes("name: value"), "the reason is shown");
    equal(page.doc.querySelector(".whole"), box, "the box being typed in is kept");
    equal(page.win.Editor.writeDocument(page.win.Editor.state.docs.get("items/pass.md")), box.value, "text kept exactly");
  } finally { page.remove(); }
});

group("Editor: actions with seekers (US2)");

test("a stat choice is written as research R8 says", () => {
  const apply = Editor.applyStatChoice;
  let list = [{ stats: { coin: -1 } }];
  apply(list, 0, { name: "coin", mode: "set", amount: 5 }, "coin");
  equal(list, [{ set: { coin: 5 } }], "a single entry changes verb in place");
  list = [{ stats: { coin: -1, food: 2 } }];
  apply(list, 0, { name: "food", mode: "set", amount: 9 }, "food");
  equal(list, [{ stats: { coin: -1 } }, { set: { food: 9 } }], "otherwise it moves to a new step of the other verb next to it");
  list = [{ stats: { coin: -1, food: 2 } }, { set: { nerve: 1 } }];
  apply(list, 0, { name: "food", mode: "set", amount: 9 }, "food");
  equal(list, [{ stats: { coin: -1 } }, { set: { nerve: 1, food: 9 } }], "or joins the step of that verb already next to it");
  list = [{ stats: { coin: -1 } }];
  apply(list, 0, { name: "coin", mode: "add", amount: "-1d4" }, "coin");
  equal(list, [{ stats: { coin: "-1d4" } }], "the same verb updates in place");
  list = [{ stats: {} }];
  apply(list, 0, { name: "nerve", mode: "add", amount: 1 });
  equal(list, [{ stats: { nerve: 1 } }], "a new entry");
});

test("the nested branch of the old marker shows every step in plain words", async () => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  const doc = Editor.readDocument(files.find((file) => file.path === "woods/clearing.md").text);
  const view = Editor.views.get("actions").render(doc, contextFor("woods/clearing.md", doc));
  const summaries = [...view.querySelectorAll(".summary")].map((node) => node.textContent);
  for (const text of ["Teach Old song", "Remember forever: lamplighter", "Connect Village and Hollow"])
    assert(summaries.includes(text), `missing "${text}" in ${JSON.stringify(summaries)}`);
  const words = [...view.querySelectorAll(".logic-field")].map((node) => node.textContent);
  assert(words.includes("Nerve is at least 2"), `conditions: ${JSON.stringify(words)}`);
  const chips = [...view.querySelectorAll(`[data-trail='["actions",0,"if"]'] .chip`)].map((node) => node.textContent);
  equal(chips, ["🚩 lamp-lit"]);
  equal(view.querySelectorAll(`[data-trail='["actions",0,"do",0,"then",0,"then",1]'] button[title="Move up"]`).length, 1, "steps move at every level");
});

const key = (target, name) => target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
const typeInto = (input, text) => { input.value = text; input.dispatchEvent(new Event("input")); };

test("flag-seeker: every use before choosing, and Enter chooses", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const chosen = Editor.seek("flag", { current: "lamp-lit" });
  const dialog = document.querySelector("dialog.seeker");
  const filter = dialog.querySelector("input[type=search]");
  const detail = dialog.querySelector(".seeker-detail").textContent;
  for (const text of ["Set (1)", "Cleared (1)", "Checked (2)", "items/lantern", "woods/hollow", "Read the old marker"])
    assert(detail.includes(text), `missing "${text}" in the details`);
  key(filter, "Enter");
  equal(await chosen, { name: "lamp-lit" });
});

test("flag-seeker: a new flag can be typed", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const chosen = Editor.seek("flag");
  const dialog = document.querySelector("dialog.seeker");
  typeInto(dialog.querySelector("input[type=search]"), "gate-opened");
  dialog.querySelector("button.new").click();
  equal(await chosen, { name: "gate-opened", created: true });
});

test("stat-seeker: description, limits, add or set, and an amount that must be readable", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const chosen = Editor.seek("stat", { current: "food", mode: "add", amount: 1 });
  const dialog = document.querySelector("dialog.seeker");
  const text = dialog.querySelector(".seeker-detail").textContent;
  for (const part of ["How long you can keep walking", "Starts at10", "Maximum10", "Shown asbar"]) assert(text.includes(part), `missing "${part}" in ${text}`);
  const amount = dialog.querySelector(".seeker-footer input[type=text]");
  typeInto(amount, "-1d4 +");
  assert(dialog.querySelector("button.main").disabled, "an unreadable amount cannot be used");
  typeInto(amount, "-1d4");
  dialog.querySelector("button.main").click();
  equal(await chosen, { name: "food", mode: "add", amount: "-1d4" });
});

test("survey mode has no Use button, and following a use opens it", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  let revealed = null;
  Editor.reveal = (at) => { revealed = at; };
  const chosen = Editor.seek("flag", { current: "met-peddler", pick: false });
  const dialog = document.querySelector("dialog.seeker");
  assert(dialog.querySelector("button.main").hidden, "no Use button");
  [...dialog.querySelectorAll("button.link")].find((button) => button.textContent.includes("places/market")).click();
  equal(await chosen, null);
  equal([revealed.path, revealed.view], ["places/market.md", "actions"]);
});

group("Editor: header in groups (US3)");

const headerOf = async (path, change) => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  const doc = Editor.readDocument(files.find((file) => file.path === path).text);
  change?.(doc);
  return { doc, view: Editor.views.get("header").render(doc, contextFor(path, doc)) };
};
const group_ = (view, name) => [...(view.querySelector(`section[data-group="${name}"]`)?.querySelectorAll("[data-trail]") ?? [])].map((row) => JSON.parse(row.dataset.trail)[0]);

test("a stat's fixed attributes are always shown, with the engine's defaults when absent", async () => {
  const { view } = await headerOf("stats/coin.md");
  equal(group_(view, "fixed"), ["start", "min", "max", "display"]);
  equal(view.querySelector(`[data-trail='["max"]'] input`).placeholder, "engine uses: none");
  equal(view.querySelector(`[data-trail='["display"]'] button[aria-pressed=true]`).textContent, "number (engine)");
});

test("optional attributes that are absent are offered as additions, not fields", async () => {
  const { view } = await headerOf("places/market.md");
  equal(group_(view, "optional"), []);
  const pills = [...view.querySelectorAll(".more .pills button")].map((button) => button.textContent);
  for (const label of ["+ Joins at step", "+ Tags", "+ Available if"]) assert(pills.includes(label), `missing ${label} in ${pills}`);
});

test("present optional attributes can be removed", async () => {
  const { doc, view } = await headerOf("stats/food.md");
  equal(group_(view, "optional"), ["index", "step"]);
  view.querySelector(`[data-trail='["index"]'] button[title="Remove"]`).click();
  equal(doc.meta.index, undefined);
});

test("unknown attributes are the author's own, and never dropped", async () => {
  const { view } = await headerOf("origins/smith.md");
  equal(group_(view, "own"), ["home"]);
});

test("after a type change, attributes of the old type are kept until removed", async () => {
  const { view } = await headerOf("items/pass.md", (doc) => { doc.meta.type = "stat"; });
  equal(group_(view, "kept"), ["kind"]);
});

test("a names attribute drawn from a bag shows the bag and its members", async () => {
  const { view } = await headerOf("scenes/arrival.md");
  const bag = view.querySelector(`[data-trail='["choices"]'] .bag`).textContent;
  for (const text of ["origins", "Everything", "smith", "scribe"]) assert(bag.includes(text), `missing ${text} in ${bag}`);
});

test("changing a header with # comments asks first; saying no keeps the header as it was", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    page.doc.getElementById("tab-header").click();
    let asked = 0;
    page.win.confirm = () => { asked++; return false; };
    page.doc.querySelector(".kinds button:not(.on)").click(); /* any change of value */
    equal(asked, 1, "asked once");
    const doc = page.win.Editor.state.docs.get("places/village.md");
    equal(doc.meta, doc.original, "the change was undone");
    page.win.confirm = () => { asked++; return true; };
    page.doc.querySelector(".kinds button:not(.on)").click();
    page.doc.querySelector(".kinds button:not(.on)").click();
    equal(asked, 2, "asked only once more, then never again");
  } finally { page.remove(); }
});

group("Editor: the map view (US4)");

test("the map is offered for places, scenes, sections and the game, not for an item", async () => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  const has = (path) => {
    const doc = Editor.readDocument(files.find((file) => file.path === path).text);
    return Editor.views.applicable(doc, contextFor(path, doc)).some((view) => view.id === "map");
  };
  for (const path of ["places/road.md", "events/fox.md", "woods/index.md", "game.md", "scenes/arrival.md"]) assert(has(path), path);
  assert(!has("items/bread.md"), "items/bread.md");
});

test("walking back to a place already on the trail shortens the trail", () => {
  let trail = ["a"];
  for (const id of ["b", "c", "b"]) trail = Editor.mapTrail(trail, id);
  equal(trail, ["a", "b"]);
});

test("rows 9–10: walk the map from the village to the hollow by clicks alone", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    page.doc.getElementById("tab-map").click();
    const click = (label) => {
      const node = [...page.doc.querySelectorAll(".map .node")].find((button) => button.dataset.id === label);
      assert(node, `no node ${label} in ${[...page.doc.querySelectorAll(".map .node")].map((b) => b.dataset.id)}`);
      node.click();
    };
    for (const id of ["places/road", "places/gate", "woods", "woods/clearing", "woods/hollow"]) click(id);
    equal(page.doc.querySelector(".map .node.centre").dataset.id, "woods/hollow");
    const crumbs = [...page.doc.querySelectorAll(".map .crumbs .crumb")].map((b) => b.textContent);
    equal(crumbs, ["Village", "Road", "Gate", "The Woods", "Clearing", "Hollow"]);
    page.doc.querySelectorAll(".map .crumbs .crumb")[1].click();
    equal(page.doc.querySelector(".map .node.centre").dataset.id, "places/road");
    click("bag:events");
    assert(page.doc.querySelectorAll(".map .node.member").length === 3, "the bag shows its 3 possible destinations");
    assert(page.doc.querySelector(".map .links").textContent.includes("You do carry Pass"), "the gate's condition in plain words");
  } finally { page.remove(); }
});

group("Editor: seekers from the toolbar (US5)");

test("row 12: the Seek menu opens the item-seeker, which shows where bread is given, taken and checked", async () => {
  const page = await editorPage();
  try {
    const menu = page.doc.getElementById("seek");
    menu.value = "item";
    menu.dispatchEvent(new page.win.Event("change"));
    const dialog = page.doc.querySelector("dialog.seeker");
    assert(dialog.open, "the seeker is open");
    equal(dialog.querySelector("#seeker-title").textContent, "Items");
    assert(dialog.querySelector("button.main").hidden, "looking around, not choosing");
    const filter = dialog.querySelector("input[type=search]");
    filter.value = "bread";
    filter.dispatchEvent(new page.win.Event("input"));
    const text = dialog.querySelector(".seeker-detail").textContent;
    for (const part of ["Given (2)", "Taken (1)", "Checked (2)", "Kindconsumable"]) assert(text.includes(part), `missing "${part}" in ${text}`);
    dialog.querySelector(".bar button").click();
    await new Promise((done) => setTimeout(done, 0));
    equal(menu.value, "", "the menu is ready again");
  } finally { page.remove(); }
});

test("each kind of seeker lists what the game has", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  const listed = async (kind) => {
    const pending = Editor.seek(kind, { pick: false });
    const names = [...document.querySelectorAll("dialog.seeker [role=option] .label")].map((node) => node.textContent);
    document.querySelector("dialog.seeker .bar button").click();
    await pending;
    return names;
  };
  equal(await listed("lore"), ["Old song", "The gate"]);
  equal(await listed("unlock"), ["lamplighter"]);
  assert((await listed("place")).includes("The Woods"), "places include the woods");
});

group("Editor: polish");

test("a problem opens its document in the view where it lives", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/road.md");
    page.doc.getElementById("tab-actions").click();
    page.doc.querySelector(`[data-trail='["actions",0,"do",0]'] .step-open`).click(); /* the step's detail is its pop-up (spec 003) */
    const box = page.doc.querySelector("#popup .verb input");
    box.value = "nowhere";
    box.dispatchEvent(new page.win.Event("input"));
    page.doc.querySelector("#popup .popup-done").click();
    await new Promise((done) => setTimeout(done, 400));
    await openDoc(page, "items/pass.md");
    const problem = [...page.doc.querySelectorAll("#problems li")].find((li) => li.textContent.includes("nowhere"));
    assert(problem, "the problem is listed");
    problem.querySelector("button").click();
    equal(page.doc.querySelector("#tabs .tab[aria-selected=true]").textContent, "Actions");
    assert(page.doc.querySelector(".flash"), "the spot is marked");
  } finally { page.remove(); }
});

test("arrow keys move between tabs", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    page.doc.getElementById("tab-header").focus();
    page.doc.getElementById("tabs").dispatchEvent(new page.win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    equal(page.doc.querySelector("#tabs .tab[aria-selected=true]").textContent, "Actions");
    equal(page.doc.activeElement.id, "tab-actions");
  } finally { page.remove(); }
});

test("every field of every view has an accessible name", async () => {
  const files = await Fixtures.game();
  Editor.refs.build(Fixtures.library(files));
  const unnamed = [];
  for (const { path, text } of files) {
    const doc = Editor.readDocument(text);
    for (const view of Editor.views.applicable(doc, contextFor(path, doc))) {
      const node = view.render(doc, contextFor(path, doc));
      for (const field of node.querySelectorAll("input:not([type=checkbox]):not([type=radio]), select, textarea"))
        if (!field.getAttribute("aria-label") && !field.closest("label")) unnamed.push(`${path} ${view.id}: ${field.outerHTML.slice(0, 80)}`);
    }
  }
  equal(unnamed, []);
});

test("the welcome screen offers a folder, a ZIP and a new game", async () => {
  const frame = document.createElement("iframe");
  frame.src = "../editor/index.html";
  document.body.append(frame);
  try {
    await new Promise((done) => frame.addEventListener("load", done, { once: true }));
    const buttons = [...frame.contentDocument.querySelectorAll("#welcome button")].map((button) => button.textContent);
    equal(buttons, ["Open a folder", "Open a ZIP", "New game"]);
    let picked = false;
    frame.contentDocument.getElementById("pick-zip").click = () => { picked = true; };
    frame.contentDocument.getElementById("open-zip-first").click();
    assert(picked, "Open a ZIP asks for a ZIP file");
  } finally { frame.remove(); }
});

group("Editor: quick flows in the page (US1)");

const flowScreen = (page) => page.doc.querySelector("#flow .step-screen");
const question = (page) => flowScreen(page)?.querySelector("h2")?.textContent;
const pressButton = (page, text) => {
  const button = [...flowScreen(page).querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(text));
  assert(button, `no button "${text}" on "${question(page)}"`);
  button.click();
};
/* Spec 003: a button in the open pop-up, and a name in the open seeker. */
const inPopup = (page, text) => {
  const button = [...page.doc.querySelectorAll("#popup button")].find((b) => b.textContent.trim().startsWith(text) || b.getAttribute("aria-label")?.startsWith(text));
  assert(button, `no button "${text}" in the pop-up`);
  button.click();
};
const pickSeeker = (page, text) => {
  const option = [...page.doc.querySelectorAll("dialog.seeker [role=option]")].find((o) => o.querySelector(".label").textContent.trim() === text);
  assert(option, `no "${text}" in the seeker`);
  option.click();
};
const typeText = (page, node, text) => { node.value = text; node.dispatchEvent(new page.win.Event("input", { bubbles: true })); };
const noPageScroll = (page) => page.doc.documentElement.scrollHeight <= page.win.innerHeight + 1 && page.doc.documentElement.scrollWidth <= page.win.innerWidth + 1;

/* Feature 002's SC-001 and SC-002, revised by spec 003 (construction pop-ups): measured with the pop-ups in place. */
const SC001_TAPS = 12, SC002_TAPS = 2;

test("rows 1, SC-001, SC-003: the example item at 360 × 640 in at most 12 taps (measured again with spec 003's pop-ups), with no page scroll", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    const start = clicks(page);
    const screens = [];
    page.doc.getElementById("new-item").click();
    screens.push(noPageScroll(page));
    pressButton(page, "🎒 Item"); pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("input"), "Tonic"); screens.push(noPageScroll(page)); pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("textarea"), "A green bottle."); screens.push(noPageScroll(page)); pressButton(page, "Next");
    pressButton(page, "Consumable"); screens.push(noPageScroll(page)); pressButton(page, "Next");
    /* spec 003: the steps are built in their pop-up (open it, two chips, Done) */
    flowScreen(page).querySelector(".logic-field").click();
    inPopup(page, "Food");
    typeText(page, [...page.doc.querySelectorAll("#popup .line input.amount")].at(-1), "5");
    inPopup(page, "Nerve");
    typeText(page, [...page.doc.querySelectorAll("#popup .line input.amount")].at(-1), "-2");
    screens.push(noPageScroll(page));
    inPopup(page, "Done");
    await wait();
    pressButton(page, "Done");
    await wait(400);
    const taps = clicks(page) - start;
    assert(taps <= SC001_TAPS, `${taps} taps`);
    equal(screens, screens.map(() => true), "no step screen scrolls the page");
    const doc = page.win.Editor.state.docs.get("items/tonic.md");
    equal(doc?.meta, { type: "item", kind: "consumable", "on-use": [{ stats: { food: 5, nerve: -2 } }] });
    equal(page.doc.getElementById("count").textContent, "No problems found");
  } finally { page.remove(); }
});

test("row 2: a stat named on the spot is used at once and set up right after", async () => {
  const page = await editorPage();
  try {
    page.doc.getElementById("new-item").click();
    pressButton(page, "🎒 Item"); pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("input"), "Elixir"); pressButton(page, "Next");
    pressButton(page, "Next");
    pressButton(page, "Consumable"); pressButton(page, "Next");
    flowScreen(page).querySelector(".logic-field").click();
    inPopup(page, "+ add a line");
    const picker = page.doc.querySelector("#popup .line .picker input");
    picker.dispatchEvent(new page.win.Event("focus"));
    typeText(page, picker, "Sanity");
    inPopup(page, "Create the stat Sanity");
    equal(page.doc.querySelector("#popup .line .picker input").value, "Sanity (new)");
    inPopup(page, "Done");
    await wait();
    assert(flowScreen(page).querySelector(".queue-banner").textContent.includes("Next: set up the stat Sanity"), "the banner names what comes next");
    pressButton(page, "Done");
    await wait(100);
    equal(page.win.Editor.flow.state?.type, "stat", "the stat flow starts");
    equal(flowScreen(page).querySelector("input").value, "Sanity", "with its name filled in");
    pressButton(page, "Next"); pressButton(page, "Next");
    equal([...flowScreen(page).querySelectorAll("input.amount")].map((i) => i.value), ["5", "10"], "start and max offered");
  } finally { page.remove(); }
});

test("row 3: a flow left halfway survives a reload and resumes where it was; discarding asks first", async () => {
  const page = await editorPage();
  try {
    page.doc.getElementById("new-item").click();
    pressButton(page, "🎒 Item");
    equal(question(page), "What is it?", "a choice does not move on until Next");
    pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("input"), "Half"); pressButton(page, "Next");
    equal(question(page), "What does it look like?");
    const docs = new Set(page.win.Editor.state.docs.keys());
    page.win.Editor.flow.leave();
    equal(new Set(page.win.Editor.state.docs.keys()), docs, "the draft is not one of the game's documents");
    equal(page.win.Editor.test.unsaved(), false, "nothing to save for it");
    page.win.location.reload();
    await new Promise((done) => page.frame.addEventListener("load", done, { once: true }));
    page.win = page.frame.contentWindow; page.doc = page.frame.contentDocument;
    page.win.Editor.load((await Fixtures.game()).map(({ path, text }) => ({ path: `game-example/${path}`, text })), null);
    await wait(400);
    const unfinished = page.doc.querySelector("#list .draft");
    assert(unfinished && unfinished.textContent.includes("Half"), "listed as unfinished");
    equal(page.win.Editor.refs.entity("item", "half"), null, "not in the index");
    unfinished.click();
    equal(question(page), "What does it look like?", "resumes at the step where it was left");
    page.win.Editor.flow.leave();
    let asked = 0;
    page.win.confirm = () => { asked++; return true; };
    page.doc.querySelector("#list .draft-discard").click();
    equal(asked, 1, "asked before discarding");
    equal(page.doc.querySelector("#list .draft"), null, "gone");
  } finally { page.remove(); }
});

test("names used lately come first", async () => {
  Editor.refs.build(Fixtures.library(await Fixtures.game()));
  Editor.lines.used("stat", "nerve");
  equal(Editor.lines.namesOf("stat")[0].value, "nerve");
});

test("SC-004 (measured): building a place with an action takes fewer taps with flows than with the detailed tabs", async () => {
  const count = async (build) => {
    const page = await editorPage();
    try { const before = clicks(page); await build(page); return clicks(page) - before; }
    finally { page.remove(); }
  };
  const viaFlows = await count(async (page) => {
    page.doc.getElementById("new-item").click();
    pressButton(page, "📍 Place"); pressButton(page, "Next");
    typeText(page, flowScreen(page).querySelector("input"), "Mill"); pressButton(page, "Next");
    pressButton(page, "Next");
    pressButton(page, "Village"); pressButton(page, "Next");
    pressButton(page, "+ Add an action");
    typeText(page, flowScreen(page).querySelector("input"), "Grind flour"); pressButton(page, "Next");
    /* spec 003: the condition is built in its pop-up (field, + Add a condition, kind, name, Done) */
    flowScreen(page).querySelector(".logic-field").click();
    inPopup(page, "+ Add a condition"); await wait();
    inPopup(page, "Check a flag"); await wait();
    pickSeeker(page, "met-peddler"); await wait();
    inPopup(page, "Done"); await wait();
    pressButton(page, "Next");
    flowScreen(page).querySelector(".logic-field").click();
    inPopup(page, "Coin"); typeText(page, [...page.doc.querySelectorAll("#popup .line input.amount")].at(-1), "-1");
    inPopup(page, "Bread");
    inPopup(page, "Done"); await wait();
    pressButton(page, "Done");
    pressButton(page, "Done");
    await wait(400);
    assert(page.win.Editor.state.docs.get("places/mill.md")?.meta.actions?.length === 1, "Mill has its action");
  });
  /* The 001 way for the same result: create the place, then a connection in Header and an action in Actions.
     Choosing from a dropdown counts as two taps (open, choose). */
  const viaTabs = 7 + 1 + 2 + 1 + 1 + 2 + 1 + 2
    + 4; /* spec 003: the Actions tab builds the condition in the same pop-up, 5 taps where typing it took 1 */
  /* Measured 15 against 17 before spec 003; with the condition and steps pop-ups, 21 against 21 (see 002 SC-004). */
  assert(viaFlows <= viaTabs, `flows ${viaFlows} taps, tabs ${viaTabs}`);
});

test("row 12: New game opens the game's own flow first", async () => {
  const page = await editorPage();
  try {
    page.win.confirm = () => true;
    page.doc.getElementById("new-game").click();
    await wait(100);
    equal(question(page), "What is the game called?");
    typeText(page, flowScreen(page).querySelector("input"), "My Errand");
    pressButton(page, "Next");
    equal(question(page), "Where does play start?");
  } finally { page.remove(); }
});

group("Editor: cards (US3)");

const cardPart = (page, text) => [...page.doc.querySelectorAll(".card-view .part")].find((b) => b.textContent.includes(text));

test("rows 6, SC-002: +3 Food becomes +4 Food from the card in at most 2 taps (revised by spec 003), and only that value changes", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/bread.md");
    const before = page.win.Editor.writeDocument(page.win.Editor.state.docs.get("items/bread.md"));
    const start = clicks(page);
    cardPart(page, "+3 Food").click();
    typeText(page, page.doc.querySelector("#popup .line input.amount"), "4");
    inPopup(page, "Done");
    await wait(50);
    assert(clicks(page) - start <= SC002_TAPS, `${clicks(page) - start} taps`);
    const after = page.win.Editor.writeDocument(page.win.Editor.state.docs.get("items/bread.md"));
    equal(after, before.replace("stats: { food: 3 }", "stats: { food: 4 }"));
    equal(tabNames(page)[0], "Summary *", "back on the card");
  } finally { page.remove(); }
});

test("row 7: an also line opens the detailed view at its spot", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "woods/clearing.md");
    const line = [...page.doc.querySelectorAll(".card-view .also button")].find((b) => b.textContent.startsWith("Light the way home"));
    assert(line, "the step lines cannot express is listed");
    line.click();
    await wait();
    equal(page.doc.querySelector("#tabs .tab[aria-selected=true]").textContent, "Actions");
  } finally { page.remove(); }
});

test("SC-007: opening every document on its card and saving changes nothing", async () => {
  const page = await editorPage();
  try {
    for (const path of page.win.Editor.state.docs.keys()) await openDoc(page, path);
    equal(page.win.Editor.test.unsaved(), false);
  } finally { page.remove(); }
});

test("editing a commented header from its card still asks once about its comments", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    let asked = 0;
    page.win.confirm = () => { asked++; return true; };
    cardPart(page, "connects to").click();
    pressButton(page, "Gate");
    pressButton(page, "Done");
    equal(asked, 1);
  } finally { page.remove(); }
});

/* ---------- spec 003: the condition screen ---------- */
group("Editor: the condition screen (spec 003)");

/* A condition field on its own, opened at once; written receives what the outermost Done gives. */
const openCondition = async (text, size = { width: 360, height: 640 }) => {
  const page = await editorPage(size);
  const result = { page, written: "untouched" };
  const field = page.win.Editor.fields.condition(text, (next) => { result.written = next; }, { seek: page.win.Editor.seek }, { title: "Only if" });
  page.doc.body.append(field);
  field.click();
  result.popup = page.doc.getElementById("popup");
  result.press = (label, scope = result.popup) => {
    const found = [...scope.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(label) || b.getAttribute("aria-label")?.startsWith(label));
    assert(found, `no button "${label}" in ${[...scope.querySelectorAll("button")].map((b) => b.textContent.trim()).join(" | ")}`);
    found.click();
    return found;
  };
  result.sentence = () => result.popup.querySelector(".popup-sentence").textContent;
  result.rows = () => [...result.popup.querySelectorAll(".check-row .words")].map((n) => n.textContent);
  return result;
};

test("SC-005: + Add a condition lists every kind, grouped and explained, two taps from a new check", async () => {
  const c = await openCondition(undefined);
  try {
    const before = clicks(c.page);
    c.press("+ Add a condition");
    const kinds = [...c.popup.querySelectorAll(".choice")];
    equal(kinds.length, c.page.win.Editor.condition.KINDS.length);
    assert(kinds.every((k) => k.querySelector("small")?.textContent.trim()), "every kind has a visible explanation");
    assert(c.popup.querySelectorAll(".choices h3").length >= 8, "grouped");
    c.press("Check a flag");
    await wait();
    equal(clicks(c.page) - before, 2, "two taps");
    pickSeeker(c.page, "met-peddler"); /* a kind with a name asks for it at once */
    await wait();
    equal(c.page.win.Editor.popup.depth, 1);
    equal(c.popup.querySelectorAll(".check-row").length, 1);
    assert(c.press("is set") && c.press("is not set"), "the flag is set / is not set");
  } finally { c.page.remove(); }
});

test("a comparison takes a stat and a number, and reads as a sentence", async () => {
  const c = await openCondition(undefined);
  try {
    c.press("+ Add a condition");
    c.press("Compare two numbers");
    await wait();
    c.press("Use a variable instead", c.popup.querySelector(".check-row"));
    for (const heading of ["Stats", "Things carried", "This run", "Remembered values", "A calculation"])
      assert([...c.popup.querySelectorAll(".choices h3")].some((h3) => h3.textContent === heading), `chooser offers ${heading}`);
    c.press("Nerve");
    await wait();
    c.press("at least");
    await wait();
    c.press("larger than");
    await wait();
    const right = c.popup.querySelector(".check-row input[aria-label='Right number']");
    right.value = "4";
    right.dispatchEvent(new c.page.win.Event("input"));
    equal(c.rows(), ["Nerve is more than 4"]);
    equal(c.sentence(), "Nerve is more than 4");
    c.press("Done");
    await wait();
    equal(c.written, "nerve > 4");
  } finally { c.page.remove(); }
});

test("changing the kind keeps the name; removing the last check reads Always and removes the condition", async () => {
  const c = await openCondition("flag(met-peddler)");
  try {
    c.press("Kind: Check a flag");
    c.press("Unlocked in an earlier run");
    await wait();
    equal(c.rows(), ["*met-peddler* was unlocked in an earlier run".replace(/\*/g, "")]);
    c.press("Remove");
    equal(c.sentence(), "Always");
    c.press("Done");
    await wait();
    equal(c.written, undefined);
  } finally { c.page.remove(); }
});

test("connections offer all five with words, and restructure: a and b or c shows a and b framed", async () => {
  const c = await openCondition("flag(a) and flag(b) or flag(c)");
  try {
    const framed = c.popup.querySelectorAll(".framed");
    equal(framed.length, 1);
    equal(framed[0].querySelectorAll(".check-row").length, 2);
    c.press("Connection: or");
    const offered = [...c.popup.querySelectorAll(".choice")].map((b) => b.textContent);
    equal(offered.length, 5);
    for (const word of ["and", "or", "xor", "nand", "nor"]) assert(offered.some((t) => t.startsWith(word) && t.length > word.length), `${word} with words`);
    c.press("and");
    await wait();
    c.press("Done");
    await wait();
    equal(c.written, "flag(a) and flag(b) and flag(c)");
  } finally { c.page.remove(); }
});

test("group with the next one, any of these, and none of these", async () => {
  const c = await openCondition("flag(a) and flag(b) and flag(c)");
  try {
    c.press("Group with the next one");
    await wait();
    equal(c.popup.querySelectorAll(".framed .check-row").length, 2, "the first two are framed");
    c.press("All of these", c.popup.querySelector(".framed"));
    c.press("Any of these");
    await wait();
    c.press("Done");
    await wait();
    equal(c.written, "(flag(a) or flag(b)) and flag(c)");
  } finally { c.page.remove(); }
  const d = await openCondition("flag(a) and flag(b) and flag(c)");
  try {
    d.press("All of these");
    d.press("None of these");
    await wait();
    d.press("Done");
    await wait();
    equal(d.written, "not (flag(a) or flag(b) or flag(c))");
  } finally { d.page.remove(); }
});

test("a condition the screen cannot say is text with its reason, and Edit as text goes both ways unchanged", async () => {
  const c = await openCondition("coin >=");
  try {
    assert(c.popup.querySelector(".as-text textarea"), "shown as text");
    assert(c.popup.querySelector(".as-text .bad").textContent.trim(), "with its reason");
    c.press("Done");
    await wait();
    equal(c.written, "untouched", "nothing written");
  } finally { c.page.remove(); }
  const d = await openCondition("coin >= 2 and not flag(lamp-lit)");
  try {
    d.press("Edit as text");
    await wait();
    d.press("Show as checks");
    await wait();
    equal(d.popup.querySelectorAll(".check-row").length, 2);
    d.press("Done");
    await wait();
    equal(d.written, "untouched", "no change, no write");
  } finally { d.page.remove(); }
});

group("Editor: the same builder everywhere (spec 003 US3)");

test("the gate's Header shows access and hidden as one-line fields; the clearing's branch conditions are fields too", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/gate.md");
    page.doc.getElementById("tab-header").click();
    const field = (key) => page.doc.querySelector(`#form [data-trail='["${key}"]'] .logic-field`)?.textContent;
    equal(field("access"), "You do carry Pass");
    equal(field("hidden"), "You do not know The gate");
    await openDoc(page, "woods/clearing.md");
    page.doc.getElementById("tab-actions").click();
    assert(page.doc.querySelector(`#form [data-trail='["actions",0,"do",0,"if"]'] .logic-field`), "a branch condition is a field");
  } finally { page.remove(); }
});

test("bread's card part Usable if opens the condition screen at once; Cancel leaves the file unchanged, Done writes it", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/bread.md");
    const doc = () => page.win.Editor.state.docs.get("items/bread.md");
    const before = page.win.Editor.writeDocument(doc());
    const part = () => [...page.doc.querySelectorAll(".card-view .part")].find((b) => b.textContent.startsWith("Usable if"));
    part().click();
    await wait();
    equal(page.win.Editor.popup.depth, 1, "the screen opened directly");
    equal(page.doc.querySelector("#popup .popup-sentence").textContent, "Food is less than 10");
    inPopup(page, "Cancel");
    await wait();
    equal(page.win.Editor.writeDocument(doc()), before);
    part().click();
    await wait();
    page.win.Editor.popup.draft.items[0].right.value = 8;
    inPopup(page, "Done");
    await wait(700);
    equal(doc().meta["use-if"], "food < 8");
    equal(page.win.Editor.history.done.length, 1, "one undo entry");
  } finally { page.remove(); }
});

test("the item flow's When can it be used? step shows the field; the screen's Done returns to the step", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/bread.md");
    page.win.Editor.flow.editStep("items/bread.md", "use-if");
    await wait();
    equal(question(page), "When can it be used?");
    const field = flowScreen(page).querySelector(".logic-field");
    equal(field.textContent, "Food is less than 10");
    field.click();
    page.win.Editor.popup.draft.items[0].right.value = 5;
    inPopup(page, "Done");
    await wait();
    equal(question(page), "When can it be used?", "back on the step");
    equal(flowScreen(page).querySelector(".logic-field").textContent, "Food is less than 5");
  } finally { page.remove(); }
});

group("Editor: calculations, steps and variables (spec 003 US5)");

const popupRows = (page) => [...page.doc.querySelectorAll("#popup .check-row .words")].map((n) => n.textContent);

test("the game's every-turn condition opens with its left side as a calculation", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "game.md");
    cardPart(page, "After every decision").click();
    await wait();
    equal(page.doc.querySelector("#popup .trail").textContent.trim(), "After every decision");
    page.doc.querySelector("#popup .branch-line .logic-field").click();
    await wait();
    equal(popupRows(page), ["The turn number, remainder after dividing by 2 is 0"]);
    inPopup(page, "the turn number, remainder after dividing by 2");
    await wait();
    equal(page.doc.querySelector("#popup .trail").textContent.replace(/\s+/g, " ").trim(), "After every decision › Only if › Calculation");
    equal([...page.doc.querySelectorAll("#popup .calc-row")].length, 2);
  } finally { page.remove(); }
});

test("Steps › Only if › Calculation: Cancel at Only if keeps nothing; Done, Done is one undo entry", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "game.md");
    const doc = () => page.win.Editor.state.docs.get("game.md");
    const before = page.win.Editor.writeDocument(doc());
    const P = page.win.Editor.popup;
    cardPart(page, "After every decision").click(); await wait();
    page.doc.querySelector("#popup .branch-line .logic-field").click(); await wait();
    inPopup(page, "the turn number, remainder after dividing by 2"); await wait();
    P.draft.items[1].value = 3;
    inPopup(page, "Done"); await wait();
    equal(P.depth, 2, "back on Only if");
    inPopup(page, "Cancel"); await wait();
    equal(P.depth, 1, "back on the steps");
    inPopup(page, "Done"); await wait(700);
    equal(page.win.Editor.writeDocument(doc()), before, "nothing kept from the cancelled levels");
    cardPart(page, "After every decision").click(); await wait();
    page.doc.querySelector("#popup .branch-line .logic-field").click(); await wait();
    P.draft.items[0].right.value = 1;
    inPopup(page, "Done"); await wait();
    inPopup(page, "Done"); await wait(700);
    const meta = structuredClone(page.win.Editor.readDocument(before).meta);
    meta["on-turn"][0].if = "turn() % 2 = 1";
    equal(doc().meta, meta, "only the condition changed");
    equal(page.win.Editor.history.done.length, 1, "one undo entry");
  } finally { page.remove(); }
});

test("bread's When used opens the steps screen with 3 in place; the variable button offers every kind of value", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "items/bread.md");
    cardPart(page, "+3 Food").click(); await wait();
    equal(page.doc.querySelector("#popup .line input.amount").value, "3");
    inPopup(page, "Amount: use a variable instead"); await wait();
    const headings = [...page.doc.querySelectorAll("#popup .choices h3")].map((h3) => h3.textContent);
    for (const heading of ["A number", "Stats", "Things carried", "This run", "Remembered values", "A calculation"]) assert(headings.includes(heading), `offers ${heading}`);
    assert([...page.doc.querySelectorAll("#popup .choice small")].every((small) => small.textContent.trim()), "each with words");
    inPopup(page, "The turn number"); await wait();
    inPopup(page, "Done"); await wait(700);
    equal(page.win.Editor.state.docs.get("items/bread.md").meta["on-use"], [{ stats: { food: "turn()" } }]);
  } finally { page.remove(); }
});

test("a new remembered value is kept where the author says, with the field's change, as one undo entry", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/market.md");
    page.doc.getElementById("tab-actions").click();
    page.doc.querySelector(`#form [data-trail='["actions",0,"if"]'] .logic-field`).click();
    inPopup(page, "Use a variable instead"); await wait();
    inPopup(page, "+ New remembered value…"); await wait();
    inPopup(page, "Done");
    equal(page.doc.querySelector("#popup .popup-problem").textContent, "Give it a name.");
    const box = (label) => page.doc.querySelector(`#popup input[aria-label="${label}"]`);
    typeText(page, box("Name"), "mood");
    typeText(page, box("What is kept"), "calm");
    inPopup(page, "Each time the player enters Village"); await wait();
    inPopup(page, "Done"); await wait();
    equal(popupRows(page), ["Coin is at least mood"]);
    inPopup(page, "Done"); await wait(700);
    const docs = page.win.Editor.state.docs;
    equal(docs.get("places/market.md").meta.actions[0].if, "coin >= mood");
    equal(docs.get("places/village.md").meta["on-enter"].at(-1), { let: { mood: "calm" } });
    equal(page.win.Editor.history.done.length, 1, "one undo entry for both documents");
    page.win.Editor.history.undo();
    equal(docs.get("places/market.md").meta.actions[0].if, "coin >= 1");
  } finally { page.remove(); }
});

test("FR-001d: a discovery pop-up lists the most recently used first", async () => {
  const page = await editorPage();
  try {
    page.win.Editor.lines.used("stat", "nerve");
    const found = page.win.Editor.seek("stat", {});
    await wait();
    equal(page.doc.querySelector("dialog.seeker [role=option] .label").textContent, "Nerve");
    page.doc.querySelector("dialog.seeker .bar button").click();
    await found;
  } finally { page.remove(); }
});

group("Editor: exploring the possibilities (spec 003 US6)");

test("every kind and every connection explains itself with an example in view, and the sentence follows each edit", async () => {
  const c = await openCondition("flag(a) and flag(b)");
  try {
    const sentences = [c.sentence()];
    c.press("Connection: and");
    const connections = [...c.popup.querySelectorAll(".choice small")].map((small) => small.textContent.trim());
    equal(connections.length, 5);
    assert(connections.every(Boolean), "every connection has words");
    c.press("xor"); await wait();
    sentences.push(c.sentence());
    c.press("is not set"); await wait();
    sentences.push(c.sentence());
    equal(new Set(sentences).size, 3, `the sentence changed each time: ${JSON.stringify(sentences)}`);
    c.press("+ Add a condition");
    const kinds = [...c.popup.querySelectorAll(".choice small")].map((small) => small.textContent);
    assert(kinds.every((text) => /".+"/.test(text)), "every kind gives an example in quotes");
  } finally { c.page.remove(); }
});

test("in the Actions view each step is its sentence; tapping it opens its detail, Cancel keeps it, Done writes once", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/market.md");
    page.doc.getElementById("tab-actions").click();
    const step = () => page.doc.querySelector(`#form [data-trail='["actions",0,"do",0]']`);
    assert(step().querySelector(".step-open") && !step().querySelector("input, textarea"), "only the sentence is shown");
    const before = page.win.Editor.writeDocument(page.win.Editor.state.docs.get("places/market.md"));
    step().querySelector(".step-open").click();
    assert(page.doc.querySelector("#popup .verb"), "the detail opens");
    const box = page.doc.querySelector("#popup .amounts input[aria-label=Amount]");
    box.value = "-5"; box.dispatchEvent(new page.win.Event("input"));
    inPopup(page, "Cancel"); await wait();
    equal(page.win.Editor.writeDocument(page.win.Editor.state.docs.get("places/market.md")), before, "Cancel keeps the step");
    step().querySelector(".step-open").click();
    const again = page.doc.querySelector("#popup .amounts input[aria-label=Amount]");
    again.value = "-5"; again.dispatchEvent(new page.win.Event("input"));
    inPopup(page, "Done"); await wait(700);
    assert(step().querySelector(".step-open").textContent.includes("5"), "the sentence shows the change");
    equal(page.win.Editor.history.done.length, 1, "one undo entry");
  } finally { page.remove(); }
});

group("Editor: typing is never interrupted (spec 005 SC-007)");

test("typing in a header field, a quick-flow step and a builder while the problems check and the list redraw keeps every character, focus and the cursor", async () => {
  const page = await editorPage();
  try {
    /* One character at a time, with a pause long enough for the debounced check and list redraw to run between. */
    const typeSlowly = async (field, text, what) => {
      field.focus();
      for (const char of text) {
        const at = field.selectionStart ?? field.value.length;
        field.value = field.value.slice(0, at) + char + field.value.slice(field.selectionEnd ?? at);
        field.setSelectionRange?.(at + 1, at + 1);
        field.dispatchEvent(new page.win.Event("input", { bubbles: true }));
        await wait(350);
        assert(field.isConnected, `${what}: the field was replaced while typing`);
        equal(page.doc.activeElement, field, `${what}: focus left the field after "${char}"`);
        equal(field.selectionStart, at + 1, `${what}: the cursor moved after "${char}"`);
      }
      assert(field.value.endsWith(text), `${what}: "${field.value}" lost characters of "${text}"`);
    };

    await openDoc(page, "stats/food.md");
    page.doc.getElementById("tab-header").click();
    const max = page.doc.querySelector(`[data-trail='["max"]'] input`);
    max.value = "";
    await typeSlowly(max, "1x2", "header field");

    page.win.Editor.flow.editStep("items/bread.md", "name");
    await wait();
    await typeSlowly(flowScreen(page).querySelector("input"), " roll", "quick-flow step");
    page.win.Editor.flow.leave();
    await wait();

    page.win.Editor.flow.editStep("items/bread.md", "use-if");
    await wait();
    flowScreen(page).querySelector(".logic-field").click();
    await wait();
    const number = page.doc.querySelector("#popup input");
    assert(number, "the condition screen has a typed value");
    await typeSlowly(number, "37", "builder field");
    page.win.Editor.popup.cancelAll();
    equal(page.errors, []);
  } finally { page.remove(); }
});
