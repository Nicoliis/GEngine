/* The steps screen (spec 003 US5): feature 002's line editor inside a pop-up.
     Editor.screens.steps(draft, api, { ctx })   draft: lines, or { t: "text", text } while edited as text
   A branch line has a condition field and its own "then" and "otherwise" lists, each opened one level up;
   amounts are typed in place, with a variable button; an entry lines cannot say is edited as written;
   "Edit as text" shows the whole list as it is written in the file. */
(() => {
  const h = (...args) => Editor.h(...args);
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

  const branch = (api, ctx) => (line, redraw) => {
    const list = (label, key) => h("button", {
      type: "button", className: "value steps-list", "aria-label": `${label}: ${listWords(line[key])}. Change it`,
      onclick: async () => {
        const next = await api.open(stepsLevel(label, line[key] ?? [], ctx));
        if (next === undefined) return;
        try { line[key] = asLines(next); } catch { return; }
        redraw();
      },
    }, h("small", {}, `${label}: `), listWords(line[key]));
    return h("div", { className: "branch-parts" },
      h("div", { className: "pair" }, h("b", {}, "Only if"),
        Editor.fields.condition(line.condition || undefined, (next) => { line.condition = next ?? ""; redraw(); }, ctx, { dice: true, title: "Only if" })),
      list("Then", "then"), list("Otherwise", "else"));
  };

  /* An entry lines cannot say, edited exactly as it is written. */
  const locked = (line, redraw) => h("div", { className: "locked-entry" },
    h("small", { className: "words" }, Editor.lines.short(line)),
    Editor.Controls.raw(line.entry, (value) => { line.entry = value; line.edited = true; redraw(); }));

  /* A plain number with a variable button; anything else is a calculation field. */
  const amount = (api, ctx) => (line, key, changed, label) => {
    const value = line[key];
    const plain = value === "" || value === undefined || typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value).trim());
    if (!plain) return Editor.fields.calculation(value, (next) => { line[key] = next ?? ""; changed(true); }, ctx, { dice: true, title: label });
    const typed = Editor.lines.amountPart(line, key, changed, label);
    const variable = h("button", { type: "button", className: "variable", title: "Use a variable instead", "aria-label": `${label}: use a variable instead`,
      onclick: async () => {
        const next = await Editor.screens.chooseValue(api, ctx, { dice: true, current: { t: "number", value: Number(value) || 0 } });
        if (next === undefined) return;
        const K = Editor.calculation;
        line[key] = next.t === "number" ? next.value : K.write(next.t === "calc" ? next.tree : { t: "group", op: "+", items: [next] }) ?? "";
        changed(true);
      } }, "𝑥");
    return h("span", { className: "amount-with-variable" }, typed, variable);
  };

  const asText = (draft, api) => {
    const problem = h("small", { className: "bad" });
    const box = h("textarea", { className: "code", value: draft.text, spellcheck: false, rows: Math.min(14, draft.text.split("\n").length + 1), "aria-label": "Steps as written in the file",
      oninput: (event) => {
        draft.text = event.target.value;
        try { Editor.readValue(draft.text); problem.textContent = ""; back.disabled = false; }
        catch (error) { problem.textContent = `Not readable yet. ${error.message.replace(/^Line \d+: /, "")}`; back.disabled = true; }
      } });
    const back = h("button", { type: "button", onclick: () => api.set(asLines(draft)) }, "Show as steps");
    return h("div", { className: "as-text" }, box, problem, back);
  };

  const steps = (draft, api, { ctx } = {}) => {
    if (!Array.isArray(draft)) return asText(draft, api);
    const editor = Editor.lines.control(draft, () => api.describe(), ctx ?? {}, {
      quick: ["stat", "item"], moves: true, branch: branch(api, ctx), locked, amount: amount(api, ctx),
    });
    return h("div", { className: "steps-screen" }, editor,
      h("div", { className: "adders" },
        h("button", { type: "button", className: "add-part", onclick: () => { draft.push({ word: "if", condition: "", then: [], else: [] }); api.redraw(); } }, "+ Add a branch (only if…)"),
        h("button", { type: "button", className: "as-text-switch", onclick: () => {
          const text = Editor.writeValue(Editor.lines.toEffects(draft, undefined) ?? []);
          api.set({ t: "text", text, shown: text, lines: draft });
        } }, "Edit as text")));
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { steps, stepsLevel, asLines });
})();
