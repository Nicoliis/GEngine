/* The editor's views, and the editor page itself running in a frame with game-example open. */
group("Editor: the page");

/* The real editor in a hidden frame, with game-example loaded as if a folder had been opened. */
const editorPage = async () => {
  const frame = document.createElement("iframe");
  frame.src = "../editor/index.html";
  frame.style.cssText = "width: 1400px; height: 900px; position: absolute; left: -9999px;";
  const errors = [];
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done, { once: true }));
  const win = frame.contentWindow;
  win.addEventListener("error", (event) => errors.push(event.message));
  win.Editor.load((await Fixtures.game()).map(({ path, text }) => ({ path: `game-example/${path}`, text })), null);
  await new Promise((done) => setTimeout(done, 400)); /* the debounced check */
  return { frame, win, doc: frame.contentDocument, errors, remove: () => frame.remove() };
};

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
const viewsOf = (path, doc) => Editor.views.applicable(doc, contextFor(path, doc)).map((view) => view.id).filter((id) => id !== "map");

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

const openDoc = async (page, path) => {
  page.doc.querySelector(`#list .doc[title="${path}"]`).click();
  await new Promise((done) => setTimeout(done, 50));
};
const tabNames = (page) => [...page.doc.querySelectorAll("#tabs .tab")].map((tab) => `${tab.textContent}${tab.disabled ? " (off)" : ""}${tab.getAttribute("aria-selected") === "true" ? " *" : ""}`);

test("row 1: tabs per kind of document", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    equal(tabNames(page), ["Text", "Header *", "Actions", "Map"]);
    await openDoc(page, "lists/greetings.md");
    equal(tabNames(page), ["Text", "List *"]);
    await openDoc(page, "lore/the-gate.md");
    equal(tabNames(page), ["Text", "Header *"]);
  } finally { page.remove(); }
});

test("the last view chosen is kept for documents of the same type", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "places/village.md");
    page.doc.getElementById("tab-actions").click();
    await openDoc(page, "places/market.md");
    equal(tabNames(page), ["Text", "Header", "Actions *", "Map"]);
    await openDoc(page, "stats/food.md");
    equal(tabNames(page), ["Text", "Header *", "Actions"], "a stat keeps its own choice");
  } finally { page.remove(); }
});

test("row 2: an edit in Header shows in Text, and undoing it leaves the file unchanged", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "stats/food.md");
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
    equal(tabNames(page), ["Text *", "Header (off)", "Actions (off)"]);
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
  const words = [...view.querySelectorAll(".words")].map((node) => node.textContent);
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
  equal(view.querySelector(`[data-trail='["display"]'] select`).options[0].textContent, "— engine uses: number");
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
    const box = page.doc.querySelector(`[data-trail='["actions",0,"do",0,"go"]'] input`);
    box.value = "nowhere";
    box.dispatchEvent(new page.win.Event("input"));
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
