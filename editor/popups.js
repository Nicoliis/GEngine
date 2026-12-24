/* The pop-up stack: every condition, calculation and list of steps is built in its own pop-up (spec 003 FR-024).
     Editor.popup.open({ title, value, render(draft, api), describe(draft), check(draft) }) -> Promise<value | undefined>
   Each level works on a deep copy of its value. An inner Done hands its draft back to the level below (no document
   change); only the outermost Done gives the value to the field, which writes once. Cancel (or Escape) discards
   that level. The trail shows every open level; an earlier title cancels back to it.
     api.redraw()    redraw this level after a change to its draft
     api.set(v)      replace this level's draft (for values that are not objects)
     api.describe()  show the sentence again after a change made while typing
     api.open(...)   open a level above; resolves into this level, which is redrawn afterwards
     api.keep(extra) a change to another document ({ path, apply(doc) }) that goes with this level's Done: handed
                     down level by level, given to the field with the outermost Done (takeExtras), dropped on Cancel */
(() => {
  const h = (...args) => Editor.h(...args);
  const stack = []; /* { options, start, draft, resolve, api, extras } */
  let handed = [];
  let dialog = null;

  const textOf = (value) => JSON.stringify(value ?? null);
  const top = () => stack[stack.length - 1];

  const draw = () => {
    const level = top();
    if (!level) return;
    const trail = h("div", { className: "trail", id: "popup-trail" }, stack.flatMap((item, i) => {
      const last = i === stack.length - 1;
      const name = last ? h("strong", {}, item.options.title)
        : h("button", { type: "button", className: "crumb", title: `Back to ${item.options.title}, without the levels above`, onclick: () => back(i) }, item.options.title);
      return i ? [h("span", { className: "sep", "aria-hidden": "true" }, " › "), name] : [name];
    }));
    const sentence = level.options.describe ? h("p", { className: "popup-sentence", "aria-live": "polite" }, Editor.words.node(level.options.describe(level.draft) ?? "")) : null;
    const body = h("div", { className: "popup-body" }, level.options.render(level.draft, level.api));
    const footer = h("div", { className: "popup-footer" }, h("small", { className: "popup-problem bad", role: "alert" }),
      h("button", { type: "button", className: "popup-cancel", onclick: cancel }, "Cancel"),
      h("button", { type: "button", className: "popup-done main", onclick: done }, "Done"));
    const scroll = dialog.querySelector(".popup-body")?.scrollTop ?? 0;
    dialog.replaceChildren(h("div", { className: "popup-head" }, trail), sentence, body, footer);
    body.scrollTop = scroll;
  };

  const close = (result) => {
    const level = stack.pop();
    if (result !== undefined) { if (stack.length) top().extras.push(...level.extras); else handed = level.extras; }
    if (!stack.length) { if (dialog.open) dialog.close(); dialog.replaceChildren(); }
    else draw();
    level.resolve(result);
  };
  /* A level can refuse Done while its draft is incomplete: check(draft) gives the problem in words. */
  const done = () => {
    const level = top();
    if (!level) return;
    const problem = level.options.check?.(level.draft);
    if (problem) { const node = dialog.querySelector(".popup-problem"); if (node) node.textContent = problem; return; }
    close(level.draft);
  };
  const cancel = () => { if (top()) close(undefined); };
  const back = (index) => { while (stack.length > index + 1) close(undefined); };
  const cancelAll = () => back(-1);

  const open = (options) => new Promise((resolve) => {
    dialog ??= document.getElementById("popup");
    if (!dialog.dataset.ready) {
      dialog.dataset.ready = "1";
      /* Escape: Cancel this level only. */
      dialog.addEventListener("cancel", (event) => { event.preventDefault(); cancel(); });
    }
    const start = structuredClone(options.value);
    const level = { options, start: textOf(start), draft: structuredClone(start), resolve, extras: [] };
    level.api = {
      redraw: () => { if (top() === level) draw(); },
      set: (value) => { level.draft = value; if (top() === level) draw(); },
      /* The sentence at the top again, without redrawing (keeps the focus while typing). */
      describe: () => {
        const node = top() === level && dialog.querySelector(".popup-sentence");
        if (node) node.replaceChildren(Editor.words.node(level.options.describe(level.draft) ?? ""));
      },
      get draft() { return level.draft; },
      open: (inner) => {
        const result = open(inner);
        /* After the caller has used the result, show this level again. */
        result.then(() => queueMicrotask(() => { if (top() === level) draw(); }));
        return result;
      },
      keep: (extra) => level.extras.push(extra),
      done, cancel,
    };
    stack.push(level);
    if (!dialog.open) dialog.showModal();
    draw();
  });

  Editor.popup = {
    open, cancelAll,
    takeExtras: () => { const list = handed; handed = []; return list; },
    get depth() { return stack.length; },
    get draft() { return top()?.draft; },
    set draft(value) { if (top()) top().api.set(value); },
    get dirty() { return stack.some((level) => textOf(level.draft) !== level.start || level.extras.length > 0); },
  };
})();
