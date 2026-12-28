/* The steps screen (spec 003 US5): feature 002's line editor inside a pop-up.
     Editor.screens.steps(draft, api, { ctx })   draft: lines, or { t: "text", text } while edited as text
   A branch line has a condition field and its own "then" and "otherwise" lists, each opened one level up;
   amounts are typed in place, with a variable button; an entry lines cannot say is edited as written;
   "Edit as text" shows the whole list as it is written in the file. Drawn by editor/elements/popups/steps*.html. */
(() => {
  const listWords = (lines) => (Array.isArray(lines) && lines.length ? lines.map(Editor.lines.short).join("; ") : "Nothing");

  /* A level's result as lines. A list edited as text is read back; text left as it was gives back the lines it
     came from, so an unchanged list is never rewritten. */
  const asLines = (value) => {
    if (Array.isArray(value)) return value;
    if (value.text === value.shown) return value.lines;
    return Editor.lines.fromEffects(Editor.readValue(value.text)).map(({ source, ...line }) => line);
  };

  const stepsLevel = (title, value, ctx) => ({
    title, value,
    check: (draft) => (Array.isArray(draft) && !Editor.lines.complete(draft) ? "Fill in every part." : null),
    describe: (lines) => (Array.isArray(lines) ? listWords(lines) : "As written in the file"),
    render: (draft, api) => steps(draft, api, { ctx }),
  });

  /* The lines the editor draws itself on this screen (editor/elements/popups/): a branch, an entry lines cannot
     say, and an amount with a variable button (a non-number amount is a calculation field). */
  const branch = (api, ctx) => (line, redraw) => Editor.ui.mount("popups/branch", { line, redraw, api, ctx });
  const locked = (line, redraw) => Editor.ui.mount("popups/locked-entry", { line, redraw });
  const amount = (api, ctx) => (line, part, changed, label) => {
    const value = line[part];
    const plain = value === "" || value === undefined || typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value).trim());
    if (!plain) return Editor.fields.calculation(value, (next) => { line[part] = next ?? ""; changed(true); }, ctx, { dice: true, title: label });
    return Editor.ui.mount("popups/amount-variable", { line, part, changed, label, api, ctx });
  };

  const steps = (draft, api, { ctx } = {}) => {
    if (!Array.isArray(draft)) return Editor.ui.mount("popups/steps-text", { draft, api });
    return Editor.ui.mount("popups/steps", {
      draft, api, ctx,
      options: { quick: ["stat", "item"], moves: true, branch: branch(api, ctx), locked, amount: amount(api, ctx) },
    });
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { steps, stepsLevel, asLines, listWords });
})();
