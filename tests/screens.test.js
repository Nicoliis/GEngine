/* Screen baselines (specs/005-editor-html-elements/contracts/screen-baseline.md, FR-024): every editor screen is
   recorded from the editor as it was before its move into editor/elements/, and must keep showing the same text,
   controls (role, name, states, value) and focus order.
     tests/?record=screens               records every snapshot and shows them as JSON, to save as
                                         tests/baseline/screens.json
     tests/?record=screens&only=<prefix> records only matching snapshots, merged into the saved ones
   Each scenario opens the editor once at a size and takes named snapshots in order. */
(() => {
  group("Screens: what every editor screen shows");

  const params = new URLSearchParams(location.search);
  const recording = params.get("record") === "screens";
  const only = params.get("only") ?? "";
  if (recording) globalThis.ONLY_GROUP = "Screens: what every editor screen shows";

  const SIZES = { phone: { width: 360, height: 640 }, desktop: { width: 1280, height: 800 } };
  const baseline = fetch("baseline/screens.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const recorded = {};

  /* What a scenario can do in its frame. */
  const helpers = (page) => {
    const d = page.doc, E = page.win.Editor;
    page.win.confirm = () => true;
    const settle = (ms = 60) => wait(ms);
    const find = (selector, text) => {
      const all = [...d.querySelectorAll(selector)];
      const node = text === undefined ? all[0] : all.find((n) => n.textContent.trim().startsWith(text));
      if (!node) throw new Error(`nothing matches ${selector}${text === undefined ? "" : ` "${text}"`}`);
      return node;
    };
    const typeOf = (path) => E.flows.typeOf(E.app.documents().get(path), path);
    /* One document of each kind, the first in path order. */
    const kinds = () => {
      const out = new Map();
      for (const path of [...E.app.documents().keys()].sort()) { const type = typeOf(path) || "page"; if (!out.has(type)) out.set(type, path); }
      return [...out];
    };
    return {
      d, E, settle, find, kinds, typeOf,
      click: async (selector, text) => { find(selector, text).click(); await settle(); },
      open: async (path) => { E.reveal({ path }); await settle(); },
      tab: async (id) => { d.getElementById(`tab-${id}`).click(); await settle(); },
      tabs: () => [...d.querySelectorAll("#tabs .tab:not(:disabled)")].map((tab) => tab.id.slice(4)),
    };
  };

  const scenario = (id, size, setup, run) => test(`${id}: matches its recorded baseline`, async () => {
    if (only && !id.startsWith(only) && !only.startsWith(id)) return;
    const page = await editorPage({ ...SIZES[size], ...setup });
    const saved = await baseline;
    const missing = [], different = [];
    try {
      const h = helpers(page);
      const snap = (name) => {
        const key = `${id}/${name}`;
        if (only && !key.startsWith(only)) return;
        const now = Screens.snapshot(page.doc);
        if (recording) { recorded[key] = now; return; }
        if (!saved[key]) { missing.push(key); return; }
        const why = Screens.differ(saved[key], now);
        if (why) different.push(`${key}: ${why}`);
      };
      await run(h, snap);
      if (!recording) {
        equal(different, [], "screens differ from their baseline");
        equal(missing, [], "record these before moving this area (tests/?record=screens)");
      }
      equal(page.errors, []);
    } finally { page.remove(); }
  });

  /* ---------- the advanced editor ---------- */

  for (const size of ["phone", "desktop"]) {
    scenario(`advanced/${size}/views`, size, {}, async (h, snap) => {
      snap("first-screen");
      for (const [type, path] of h.kinds()) {
        await h.open(path);
        snap(`${type}/opened`);
        for (const id of h.tabs()) { await h.tab(id); snap(`${type}/${id}`); }
      }
    });

    scenario(`advanced/${size}/panels`, size, {}, async (h, snap) => {
      if (size === "phone") { await h.click("#show-list"); snap("document-list"); await h.click("#show-list"); }
      else snap("document-list");
      await h.click("#show-problems"); snap("problems/none");
      await h.click("#show-problems");
      h.E.test.create("places/broken.md", "---\nname: Broken\ntype: location\nexits: [nowhere\n---\nBad header.\n");
      await h.settle(450);
      await h.click("#show-problems"); snap("problems/some");
      await h.click("#show-problems");
      await h.click("#show-more"); snap("more-menu");
    });

    /* ---------- pop-ups and seekers ---------- */

    scenario(`popups/${size}/builders`, size, {}, async (h, snap) => {
      const ctx = { seek: h.E.seek, refs: h.E.refs };
      const field = h.E.fields.condition("flag(lamp-lit) and (flag(met-peddler) or (coin + 1) * 2 >= 3)", () => {}, ctx, {});
      h.d.body.append(field);
      field.click(); await h.settle(); snap("condition");
      await h.click("#popup button.value", "("); snap("condition/calculation");
      await h.click("#popup button.variable"); snap("condition/calculation/value");
      h.E.popup.cancelAll(); await h.settle();
      field.remove();
      const steps = h.E.fields.steps([{ give: "bread" }, { stats: { coin: -1 } }, { say: "Thank you." }], () => {}, ctx, {});
      h.d.body.append(steps);
      steps.click(); await h.settle(); snap("steps");
      h.E.popup.cancelAll(); await h.settle();
      steps.remove();
    });

    scenario(`seekers/${size}/each-kind`, size, {}, async (h, snap) => {
      for (const kind of ["flag", "stat", "item", "lore", "place", "unlock", "value"]) {
        const pending = h.E.seek(kind, { pick: false });
        await h.settle();
        snap(kind);
        h.find("dialog.seeker .bar button").click();
        await pending;
      }
    });

    /* ---------- quick flows ---------- */

    scenario(`flows/${size}/new`, size, {}, async (h, snap) => {
      await h.click("#new-item"); snap("choose-kind");
      h.E.flow.leave(); await h.settle();
    });

    scenario(`flows/${size}/steps`, size, {}, async (h, snap) => {
      for (const [type, path] of h.kinds()) {
        const flow = h.E.flows.get(type);
        if (!flow) continue;
        await h.open(path);
        for (const step of flow.steps) {
          h.E.flow.editStep(path, step.id);
          await h.settle();
          if (h.E.flow.active) snap(`${type}/${step.id}`);
          if (h.E.popup.depth) h.E.popup.cancelAll();
          if (h.E.flow.active) h.E.flow.leave();
          await h.settle();
        }
      }
    });

    /* ---------- Workshop mode ---------- */

    scenario(`workshop/${size}/board-and-cards`, size, { mode: "workshop" }, async (h, snap) => {
      snap("board");
      const W = h.E.workshop;
      W.profile.unlockAll(W.tools.all());
      W.refresh(); await h.settle();
      snap("board/unlocked");
      for (const [type, path] of h.kinds()) {
        W.flip(path); await h.settle();
        snap(`card/${type}`);
        h.d.querySelector("#workshop .ws-sheet .ws-sheet-head button")?.click();
        await h.settle();
      }
      W.profile.update((p) => { p.view = "stack"; });
      W.refresh(); await h.settle();
      snap("stack");
    });

    scenario(`workshop/${size}/sheets`, size, { mode: "workshop" }, async (h, snap) => {
      const W = h.E.workshop; /* tools still locked, so "More tools…" is offered */
      W.flip("places/market.md"); await h.settle();
      await h.click('#workshop .ws-pin[data-coach="pin:player-can"] .ws-blank'); snap("picker");
      await h.click(".ws-picker .ws-sheet-head button");
      await h.click("#workshop .ws-add-pin"); snap("add-pin-menu");
      await h.click("#workshop .ws-menu button", "More tools"); snap("more-tools");
      await h.click("#workshop .ws-more-toggle"); snap("more-menu");
      await h.click("#workshop .ws-more button", "Your profile"); snap("profile");
      await h.click("#workshop .ws-more-toggle");
      await h.click("#workshop .ws-more button", "📜 Quests"); snap("quests");
      await h.click('#workshop [data-coach="new-card"]'); snap("new-card");
    });
  }

  /* Spec 006: a card with Tags, Pull from… and Values pins, and the pickers they open. */
  for (const size of ["phone", "desktop"]) {
    scenario(`workshop/${size}/pulls`, size, { mode: "workshop" }, async (h, snap) => {
      const W = h.E.workshop;
      W.profile.unlockAll(W.tools.all());
      const docs = h.E.app.documents();
      docs.get("game.md").meta.visitor = "/drawuniquefrom(tag=wanted)";
      for (const path of ["items/bread.md", "items/lantern.md"]) docs.get(path).meta.tags = "wanted, small";
      docs.get("items/bread.md").meta.price = 2;
      docs.get("items/lantern.md").meta.price = 5;
      h.E.changed();
      await h.settle(450);
      W.flip("game.md"); await h.settle();
      snap("game-card");
      await h.click('#workshop .ws-pin[data-coach="pin:pull"] [data-coach="pull-source"]'); snap("source-menu");
      await h.click("#workshop .ws-menu .ws-menu-close");
      W.flip("items/bread.md"); await h.settle();
      snap("item-card");
      await h.click("#workshop .ws-add-tag"); snap("tag-picker");
      await h.click(".ws-picker .ws-sheet-head button");
      await h.click("#workshop .ws-insert"); snap("insert-menu");
    });
  }

  /* Spec 007: a table card with its Rows pin (weights and chances), its add menu, and a "Give one from" result. */
  for (const size of ["phone", "desktop"]) {
    scenario(`workshop/${size}/tables`, size, { mode: "workshop" }, async (h, snap) => {
      const W = h.E.workshop;
      W.profile.unlockAll(W.tools.all());
      const docs = h.E.app.documents();
      for (const path of ["items/bread.md", "items/lantern.md"]) docs.get(path).meta.tags = "supplies";
      docs.set("tables/crate.md", h.E.readDocument("---\ntype: table\nentries:\n  - pick: bread\n    weight: 6\n  - tag: supplies\n    weight: 2\n  - nothing: true\n    weight: 2\n---\nWhat a crate holds.\n"));
      docs.get("game.md").meta.find = "/drawfrom(crate)";
      h.E.changed();
      await h.settle(450);
      W.flip("tables/crate.md"); await h.settle();
      snap("table-card");
      W.flip("game.md"); await h.settle();
      snap("pull-from-table");
    });
  }

  /* Record mode: the snapshots as JSON, to save as tests/baseline/screens.json. */
  if (recording) test("record: write the snapshots", async () => {
    const merged = only ? { ...(await baseline), ...recorded } : recorded;
    const sorted = Object.fromEntries(Object.keys(merged).sort().map((key) => [key, merged[key]]));
    const box = document.createElement("textarea");
    box.id = "record";
    box.rows = 20;
    box.style.width = "100%";
    box.textContent = JSON.stringify(sorted, null, 1);
    document.body.prepend(box);
    assert(Object.keys(recorded).length > 0, "nothing was recorded");
  });
})();
