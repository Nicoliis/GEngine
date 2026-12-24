/* The editor on a phone (360 × 640) and on both sides of the 1024 px switch. */
group("Editor: layout");

const visibleControls = (page) => [...page.doc.querySelectorAll("button, select, input:not([type=checkbox]):not([type=radio]), [role=tab]")]
  .filter((node) => node.offsetParent !== null && !node.closest("[hidden], dialog:not([open])") && page.win.getComputedStyle(node).visibility !== "hidden");
const small = (page) => visibleControls(page).map((node) => [node, node.getBoundingClientRect()])
  .filter(([, box]) => box.width > 0 && (box.width < 44 || box.height < 44))
  .map(([node, box]) => `${node.tagName.toLowerCase()}${node.id ? "#" + node.id : ""} "${(node.textContent || node.placeholder || node.getAttribute("aria-label") || "").trim().slice(0, 20)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
globalThis.layoutChecks = { visibleControls, small };

test("at 360 × 640: no sideways scroll and every control at least 44 × 44", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    assert(page.doc.documentElement.scrollWidth <= 360, `page is ${page.doc.documentElement.scrollWidth} px wide`);
    equal(small(page), []);
  } finally { page.remove(); }
});

test("below 1024 px the list and the problems are behind buttons; from 1024 px three columns", async () => {
  const narrow = await editorPage({ width: 1023, height: 800 });
  try {
    const d = narrow.doc;
    const shown = (node) => node.getClientRects().length > 0;
    assert(!shown(d.querySelector("nav")), "the list is hidden");
    assert(!shown(d.querySelector("aside")), "the problems are hidden");
    d.getElementById("show-list").click();
    assert(shown(d.querySelector("nav")), "the Documents button shows the list");
    d.querySelector("#list .doc").click();
    assert(!shown(d.querySelector("nav")), "choosing a document closes the list");
  } finally { narrow.remove(); }
  const wide = await editorPage({ width: 1024, height: 800 });
  try {
    const d = wide.doc;
    const [nav, main, aside] = ["nav", "main", "aside"].map((tag) => d.querySelector(tag).getBoundingClientRect());
    assert(nav.right <= main.left && main.right <= aside.left, "side by side");
    assert(d.getElementById("show-list").getClientRects().length === 0, "no Documents button");
  } finally { wide.remove(); }
});

test("SC-003: every step screen of every flow fits a 360 × 640 screen", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    const F = page.win.Editor.flow;
    const misfits = [];
    const each = (label) => {
      const steps = F.state.steps();
      for (let i = 0; i < steps.length; i++) {
        F.state.index = i;
        F.redraw();
        const screen = page.doc.querySelector(".step-screen");
        const bar = screen.querySelector(".step-bar").getBoundingClientRect();
        const head = screen.querySelector(".step-head").getBoundingClientRect();
        if (page.doc.documentElement.scrollHeight > 641 || page.doc.documentElement.scrollWidth > 361 || bar.bottom > 641 || head.top < 0)
          misfits.push(`${label} ${steps[i].id}`);
      }
    };
    for (const type of ["item", "stat", "location", "scene", "lore", "page", "list", "action"]) {
      F.start(type, { name: "Test" });
      if (type === "scene") F.state.offers = "choices";
      each(type);
      F.leave();
    }
    F.fill("game.md", "game");
    each("game");
    F.leave();
    equal(misfits, []);
  } finally { page.remove(); }
});

group("Editor: denser detailed views (US4)");

test("at 360 × 640 the clearing's Header and Actions pass, and its first action shows its condition and first step without scrolling", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    await openDoc(page, "woods/clearing.md");
    for (const tab of ["header", "actions"]) {
      page.doc.getElementById(`tab-${tab}`).click();
      assert(page.doc.documentElement.scrollWidth <= 360, `${tab}: page is ${page.doc.documentElement.scrollWidth} px wide`);
      equal(small(page), [], tab);
    }
    page.doc.querySelector("#form details.card > summary").click();
    const form = page.doc.getElementById("form");
    /* visible: its first line is on screen without scrolling */
    const inside = (node) => { const box = node.getBoundingClientRect(); return box.top >= form.getBoundingClientRect().top && box.top + 44 <= 640; };
    assert(inside(page.doc.querySelector(`#form [data-trail='["actions",0,"if"]'] .logic-field`)), "the condition is visible");
    assert(inside(page.doc.querySelector(`#form [data-trail='["actions",0,"do",0]']`)), "the first step is visible");
  } finally { page.remove(); }
});

test("in a stat's Header, how it is shown is a row of buttons, not a dropdown", async () => {
  const page = await editorPage();
  try {
    await openDoc(page, "stats/coin.md");
    page.doc.getElementById("tab-header").click();
    const row = page.doc.querySelector(`[data-trail='["display"]']`);
    assert(row.querySelectorAll("button[aria-pressed]").length >= 3, "buttons");
    equal(row.querySelector("select"), null, "no dropdown");
  } finally { page.remove(); }
});

group("Editor: accessibility of cards and flows");

const unnamed = (root) => [...root.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea, button")]
  .filter((node) => node.getClientRects().length > 0)
  .filter((node) => !(node.getAttribute("aria-label") || node.closest("label") || (node.tagName === "BUTTON" && node.textContent.trim())))
  .map((node) => node.outerHTML.slice(0, 90));

test("every field and button on every card and every step screen has an accessible name", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    const problems = [];
    for (const path of page.win.Editor.state.docs.keys()) {
      await openDoc(page, path);
      problems.push(...unnamed(page.doc.getElementById("form")).map((html) => `${path}: ${html}`));
    }
    const F = page.win.Editor.flow;
    for (const type of ["item", "stat", "location", "scene", "lore", "page", "list", "action"]) {
      F.start(type, { name: "Test" });
      const steps = F.state.steps();
      for (let i = 0; i < steps.length; i++) {
        F.state.index = i; F.redraw();
        problems.push(...unnamed(page.doc.getElementById("flow")).map((html) => `${type} ${steps[i].id}: ${html}`));
        equal(page.doc.activeElement?.id, "step-question", `${type} ${steps[i].id}: focus on the question`);
      }
      F.leave();
    }
    equal(problems, []);
  } finally { page.remove(); }
});

test("nothing works by hover alone: no hover rule shows or hides anything, and every tooltip has words too", async () => {
  const page = await editorPage();
  try {
    const hoverRules = [...page.doc.styleSheets].flatMap((sheet) => [...sheet.cssRules])
      .flatMap((rule) => (rule.cssRules ? [...rule.cssRules] : [rule]))
      .filter((rule) => /:hover/.test(rule.selectorText ?? "") && /display|visibility|opacity|height|width/.test(rule.style?.cssText ?? ""));
    equal(hoverRules.map((rule) => rule.cssText), []);
    await openDoc(page, "items/bread.md");
    const silent = [...page.doc.querySelectorAll("[title]")].filter((node) => node.getClientRects().length > 0 && node.getAttribute("title"))
      .filter((node) => !(node.getAttribute("aria-label") || node.textContent.trim()))
      .map((node) => node.outerHTML.slice(0, 80));
    equal(silent, []);
  } finally { page.remove(); }
});

test("SC-006: at 360 × 640 the condition screen four levels deep, the calculation screen and the value chooser fit, with named 44 px controls", async () => {
  const page = await editorPage({ width: 360, height: 640 });
  try {
    const popup = page.doc.getElementById("popup");
    const fits = (what) => {
      const body = popup.querySelector(".popup-body");
      assert(body.scrollWidth <= body.clientWidth + 1, `${what}: ${body.scrollWidth} px wide in ${body.clientWidth}`);
      assert(popup.getBoundingClientRect().width <= 360, `${what}: the pop-up is wider than the screen`);
      equal(small(page), [], what);
      equal(unnamed(popup), [], `${what}: every control has a name`);
    };
    const field = page.win.Editor.fields.condition("flag(a) and (flag(b) or (flag(c) and (flag(d) or (flag(e) and (coin + 1) * 2 >= 3))))", () => {}, { seek: page.win.Editor.seek }, {});
    page.doc.body.append(field);
    field.click();
    await wait();
    equal(popup.querySelectorAll(".framed .framed .framed .framed").length, 1, "four nested groups");
    fits("condition screen");
    [...popup.querySelectorAll("button.value")].find((b) => b.textContent.includes("plus")).click();
    await wait();
    fits("calculation screen");
    popup.querySelector("button.variable").click();
    await wait();
    fits("value chooser");
  } finally { page.remove(); }
});
