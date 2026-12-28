/* Speed with a 200-document game (spec 005 SC-006, FR-018): opening a document, switching views, opening a pop-up
   and drawing the board may be at most 10% slower (plus 5 ms) than when the times were recorded.
   Times depend on the machine, so they are kept per machine (browser and number of processors): on a machine with
   no recorded times the test only shows them.
     tests/?record=timing   records this machine's times, merged with the others, to save as tests/baseline/timing.json
   Each time is the median of five tries. The headless run cannot measure speed (virtual time): record and compare
   in a normal browser window. */
(() => {
  const GROUP = "Speed: a 200-document game";
  group(GROUP);

  const recording = new URLSearchParams(location.search).get("record") === "timing";
  if (recording) globalThis.ONLY_GROUP = GROUP;
  const machine = `${navigator.userAgent} | ${navigator.hardwareConcurrency} cores`;
  const saved = fetch("baseline/timing.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

  /* game-example copied into numbered folders until there are 200 documents or more. */
  const bigGame = async () => {
    const base = await Fixtures.game();
    const docs = [...base];
    for (let copy = 1; docs.length < 200; copy++)
      for (const { path, text } of base) if (path !== "game.md") docs.push({ path: `copy${copy}/${path}`, text });
    return docs.map(({ path, text }) => ({ path: `game-example/${path}`, text }));
  };

  const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const time = async (action, settle = 0) => {
    const tries = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      await action(i);
      tries.push(performance.now() - start);
      if (settle) await wait(settle);
    }
    return Math.round(median(tries) * 10) / 10;
  };

  test("opening a document, switching views, opening a pop-up and drawing the board stay as fast as recorded", async () => {
    const measured = {};
    const page = await editorPage({ width: 1280, height: 800 });
    try {
      const E = page.win.Editor;
      E.load(await bigGame(), null);
      await wait(500);
      const paths = ["places/market.md", "items/bread.md", "stats/food.md", "scenes/arrival.md", "places/road.md"];
      measured.open = await time((i) => E.reveal({ path: paths[i] }));
      E.reveal({ path: "places/market.md" });
      const tabs = ["text", "header", "actions", "map", "card"];
      measured.view = await time((i) => page.doc.getElementById(`tab-${tabs[i]}`).click());
      measured.popup = await time(() => {
        const field = E.fields.condition("flag(lamp-lit) and coin >= 3", () => {}, { seek: E.seek, refs: E.refs }, {});
        page.doc.body.append(field);
        field.click();
        E.popup.cancelAll();
        field.remove();
      });
      E.app.showMode("workshop");
      await wait(100);
      measured.board = await time(() => E.workshop.refresh());
      equal(page.errors, []);
    } finally { page.remove(); }

    const all = await saved;
    /* The headless run (tests/headless.ps1) uses virtual time, where the clock does not move while code runs. */
    if (Object.values(measured).every((ms) => ms === 0)) { console.info("Speed is not measured under virtual time: open tests/ in a browser window."); return; }
    if (recording) {
      const box = document.createElement("textarea");
      box.id = "record";
      box.textContent = JSON.stringify({ ...all, [machine]: measured }, null, 1);
      document.body.prepend(box);
      return;
    }
    const before = all[machine];
    if (!before) { console.info("Speed (no recorded times for this machine):", measured); return; }
    const slower = Object.entries(measured).filter(([what, ms]) => before[what] !== undefined && ms > before[what] * 1.1 + 5)
      .map(([what, ms]) => `${what}: ${ms} ms, recorded ${before[what]} ms`);
    equal(slower, [], "slower than recorded on this machine");
  });
})();
