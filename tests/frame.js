/* The real editor in a hidden frame, with game-example loaded as if a folder had been opened.
   editorPage({ width, height }) sizes the frame, so phone layouts can be checked (360 × 640).
   It opens the advanced editor unless mode: "workshop" is asked for (a fresh profile opens Workshop mode).
   clicks(page) counts every click inside the frame, for the tap targets of the success criteria. */
(() => {
  globalThis.editorPage = async ({ width = 1400, height = 900, mode = "advanced" } = {}) => {
    const frame = document.createElement("iframe");
    frame.src = "../editor/index.html";
    frame.style.cssText = `width: ${width}px; height: ${height}px; position: absolute; left: -9999px; top: 0; border: 0;`;
    const errors = [];
    document.body.append(frame);
    await new Promise((done) => frame.addEventListener("load", done, { once: true }));
    const win = frame.contentWindow;
    win.addEventListener("error", (event) => errors.push(event.message));
    win.addEventListener("unhandledrejection", (event) => errors.push(String(event.reason?.stack ?? event.reason)));
    try { win.localStorage.clear(); } catch { /* no storage */ }
    await win.Editor.ready; /* its visual elements are loaded before anything is drawn */
    win.Editor.workshop?.profile?.update((profile) => { profile.mode = mode; });
    win.Editor.load((await Fixtures.game()).map(({ path, text }) => ({ path: `game-example/${path}`, text })), null);
    await new Promise((done) => setTimeout(done, 400)); /* the debounced check */
    const page = { frame, win, doc: frame.contentDocument, errors, remove: () => frame.remove(), count: 0 };
    page.doc.addEventListener("click", () => { page.count++; }, true);
    return page;
  };

  globalThis.clicks = (page) => page.count;
  globalThis.wait = (ms = 50) => new Promise((done) => setTimeout(done, ms));

  globalThis.openDoc = async (page, path) => {
    page.doc.querySelector(`#list .doc[title="${path}"]`).click();
    await wait();
  };

  globalThis.tabNames = (page) => [...page.doc.querySelectorAll("#tabs .tab")]
    .map((tab) => `${tab.textContent}${tab.disabled ? " (off)" : ""}${tab.getAttribute("aria-selected") === "true" ? " *" : ""}`);
})();
