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
                     down level by level, given to the field with the outermost Done (takeExtras), dropped on Cancel
   The dialog is drawn by editor/elements/popups/stack.html. */
(() => {
  const stack = []; /* { options, start, draft, resolve, api, extras } */
  let handed = [];
  let dialog = null;

  const textOf = (value) => JSON.stringify(value ?? null);
  const top = () => stack[stack.length - 1];

  /* What the dialog shows: the titles of every level, and the top level's sentence, body and problem. */
  const show = () => {
    const level = top();
    const body = dialog.querySelector(".popup-body");
    const scroll = body?.scrollTop ?? 0;
    Editor.ui.instance(dialog).update({
      titles: stack.map((item) => item.options.title),
      level: level && { described: Boolean(level.options.describe), sentence: level.options.describe?.(level.draft) ?? "", body: level.body, problem: level.problem ?? "" },
      cancel, done, back,
    });
    const after = dialog.querySelector(".popup-body");
    if (after) after.scrollTop = scroll;
  };
  /* The top level drawn again from its draft. */
  const draw = () => {
    const level = top();
    if (!level) return;
    level.body = level.options.render(level.draft, level.api);
    level.problem = "";
    show();
  };

  const close = (result) => {
    const level = stack.pop();
    if (result !== undefined) { if (stack.length) top().extras.push(...level.extras); else handed = level.extras; }
    if (!stack.length) { if (dialog.open) dialog.close(); show(); }
    else draw();
    level.resolve(result);
  };
  /* A level can refuse Done while its draft is incomplete: check(draft) gives the problem in words. */
  const done = () => {
    const level = top();
    if (!level) return;
    const problem = level.options.check?.(level.draft);
    if (problem) { level.problem = problem; show(); return; }
    close(level.draft);
  };
  const cancel = () => { if (top()) close(undefined); };
  const back = (index) => { while (stack.length > index + 1) close(undefined); };
  const cancelAll = () => back(-1);

  /* The dialog element takes the place of the empty one in editor/index.html as soon as the elements are loaded, so
     the page holds the same #popup from then on. Escape is Cancel there. */
  const place = () => {
    if (dialog) return;
    const empty = document.getElementById("popup");
    if (!empty || !Editor.ui.has("popups/stack")) return;
    dialog = Editor.ui.mount("popups/stack", { titles: [], level: null, cancel, done, back });
    empty.replaceWith(dialog);
  };
  Editor.ready?.then(place, () => {});

  const open = (options) => new Promise((resolve) => {
    place();
    const start = structuredClone(options.value);
    const level = { options, start: textOf(start), draft: structuredClone(start), resolve, extras: [] };
    level.api = {
      redraw: () => { if (top() === level) draw(); },
      set: (value) => { level.draft = value; if (top() === level) draw(); },
      /* The sentence at the top again, without redrawing (keeps the focus while typing). */
      describe: () => { if (top() === level) show(); },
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
