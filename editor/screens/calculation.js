/* The calculation screen and the value chooser (spec 003 US5).
     Editor.screens.calculation(draft, api, { ctx, dice })   values and operators in order; brackets are groups
     Editor.screens.chooseValue(api, ctx, { dice, current }) -> Promise<value | undefined>
   The chooser is where a variable is discovered: stats, item counts, the turn, runs, remembered values,
   a plain number or a whole calculation. A sequence is restructured by writing it out and reading it back
   through the engine's own reader, so precedence is always the engine's. */
(() => {
  const h = (...args) => Editor.h(...args);
  const K = () => Editor.calculation;
  const OP_LABELS = { "+": "plus", "-": "minus", "*": "times", "/": "divided by", "%": "remainder after dividing by" };
  const seek = (ctx, kind, options) => (ctx?.seek ?? Editor.seek)(kind, options);
  const replace = (target, next) => { for (const key of Object.keys(target)) delete target[key]; Object.assign(target, structuredClone(next)); };

  /* ---------- the value chooser ---------- */

  const choice = (label, about, onclick, on = false) =>
    h("button", { type: "button", className: `choice${on ? " on" : ""}`, onclick }, h("strong", {}, label), about && h("small", {}, about));

  /* Names recent first (spec 003 FR-001d), with how often each is used. */
  const usesOf = (kind, name) => {
    const entity = Editor.refs?.entities?.(kind)?.find((e) => e.name === name || e.doc === name || (e.doc && e.doc.split("/").pop() === name));
    const n = entity ? Object.entries(entity.uses).filter(([how]) => how !== "defines").reduce((sum, [, list]) => sum + list.length, 0) : 0;
    return n === 1 ? "1 use" : `${n} uses`;
  };
  const stats = () => (Editor.lines?.namesOf("stat") ?? []).map((o) => ({ name: String(o.value).split("/").pop(), display: o.label }));
  const remembered = () => (Editor.lines?.namesOf("value") ?? []).map((o) => o.value);

  /* Where a new remembered value can first be kept: a place's "each time the player enters", or an action. */
  const keepers = () => {
    const list = [];
    for (const [path, doc] of Editor.app?.documents?.() ?? []) {
      if (doc.error) continue;
      const title = Editor.app.titleOfDoc(path, doc);
      if (String(Engine.pick(doc.meta, "type") ?? "").toLowerCase() === "location") list.push({ id: `enter:${path}`, path, kind: "enter", label: `Each time the player enters ${title}` });
      const actions = Engine.pick(doc.meta, "actions");
      if (Array.isArray(actions)) actions.forEach((action, index) => action && typeof action === "object" && list.push({ id: `action:${path}:${index}`, path, kind: "action", index, label: `${title}: ${Engine.pick(action, "label") ?? "an action"}` }));
    }
    return list;
  };
  /* let: { name: value } appended to the chosen list of steps. */
  const keepIn = (doc, where, name, value) => {
    const { keyOf } = Editor.Controls;
    const entry = { let: { [name]: Editor.Controls.number(String(value)) } };
    const owner = where.kind === "enter" ? doc.meta : doc.meta[keyOf(doc.meta, "actions")]?.[where.index];
    if (!owner) return;
    const key = keyOf(owner, where.kind === "enter" ? "on-enter" : "do");
    const list = owner[key];
    owner[key] = list === undefined || list === "" ? [entry] : [...(Array.isArray(list) ? list : [list]), entry];
    Editor.changed?.();
  };

  const newRemembered = (inner) => inner.open({
    title: "New remembered value", value: { name: "", value: "", where: null },
    check: (d) => (!d.name ? "Give it a name." : !String(d.value).trim() ? "Say what is kept." : !d.where ? "Choose where it is first kept." : null),
    describe: (d) => (d.name ? `Keep ${d.name}${d.where ? ` — ${d.where.label}` : ""}` : "Name it, say what is kept, and where it is first kept"),
    render: (draft, api) => h("div", { className: "choices" },
      h("label", { className: "row" }, h("span", {}, "Name"), h("input", { type: "text", value: draft.name, spellcheck: false, placeholder: "such as greeting", "aria-label": "Name", oninput: (event) => { draft.name = event.target.value.trim(); api.describe(); } })),
      h("label", { className: "row" }, h("span", {}, "What is kept"), h("input", { type: "text", value: draft.value, spellcheck: false, placeholder: "a text, a number or a /command", "aria-label": "What is kept", oninput: (event) => { draft.value = event.target.value; } })),
      h("section", {}, h("h3", {}, "Where it is first kept"),
        keepers().map((where) => choice(where.label, null, () => { draft.where = where; api.redraw(); }, draft.where?.id === where.id)))),
  });

  /* One section per kind of value; each button finishes the chooser with its value. */
  const chooserBody = (inner, ctx, dice) => {
    const pick = (value) => { if (value.t === "stat") Editor.lines?.used("stat", value.name); if (value.t === "remembered") Editor.lines?.used("value", value.name); inner.set(value); inner.done(); };
    return h("div", { className: "choices" },
      h("section", {}, h("h3", {}, "A number"), choice("A number", "Typed in place, such as 4", () => pick({ t: "number", value: 0 }))),
      h("section", {}, h("h3", {}, "Stats"), stats().map((stat) => choice(stat.display, `The player's ${stat.display} now · ${usesOf("stat", stat.name)}`, () => pick({ t: "stat", name: stat.name }))),
        choice("+ New stat…", "Name it here; it is set up right after", async () => {
          const found = await seek(ctx, "stat", {});
          if (found) pick({ t: "stat", name: String(found.name).split("/").pop() });
        })),
      h("section", {}, h("h3", {}, "Things carried"), choice("How many of an item…", "The number of an item the player carries", async () => {
        const found = await seek(ctx, "item", {});
        if (found) pick({ t: "count", item: found.name });
      })),
      h("section", {}, h("h3", {}, "This run"),
        choice("The turn number", "How many turns have passed", () => pick({ t: "turn" })),
        choice("The number of runs", "How many times the story was played before", () => pick({ t: "runs" }))),
      h("section", {}, h("h3", {}, "Remembered values"),
        remembered().map((name) => choice(name, `A value kept earlier · ${usesOf("value", name)}`, () => pick({ t: "remembered", name }))),
        choice("+ New remembered value…", "Name it and choose where it is first kept", async () => {
          const made = await newRemembered(inner);
          if (!made) return;
          inner.keep({ path: made.where.path, apply: (doc) => keepIn(doc, made.where, made.name, made.value) });
          pick({ t: "remembered", name: made.name });
        })),
      dice ? h("section", {}, h("h3", {}, "Dice"), choice("A roll of dice", "Such as 1d6, rolled when it is used", () => pick({ t: "dice", count: 1, sides: 6 }))) : null,
      h("section", {}, h("h3", {}, "A calculation"), choice("A calculation…", "Values joined with plus, minus, times…", async () => {
        const tree = await inner.open(calculationLevel(K().read(""), ctx, dice));
        if (tree !== undefined) pick({ t: "calc", tree });
      })));
  };

  const chooseValue = (api, ctx, { dice = false, current } = {}) => api.open({
    title: "Choose a value", value: current ?? null,
    describe: (value) => (value ? Editor.words.calculationTree({ t: "group", op: "+", items: [value] }) : "Pick what goes here"),
    render: (draft, inner) => chooserBody(inner, ctx, dice),
  });

  /* ---------- the calculation screen ---------- */

  const calculationLevel = (value, ctx, dice) => ({
    title: "Calculation", value,
    describe: (tree) => Editor.words.calculationTree(tree),
    render: (draft, api) => calculation(draft, api, { ctx, dice }),
  });

  const itemText = (item) => (item.t === "group" ? (item.items.length > 1 ? `(${K().write(item)})` : K().write(item) ?? "0") : K().valueText(item));
  /* The sequence with operator `op` at position `index`, read again by the engine. */
  const resequence = (g, index, op, bare = -1) => {
    const ops = g.items.slice(1).map((_, i) => (i === index ? op : g.op));
    const text = g.items.map((item, i) => (i ? ` ${ops[i - 1]} ` : "") + (i === bare ? K().write(item) ?? "0" : itemText(item))).join("");
    return K().read(text);
  };

  const opButton = (g, index, api) => h("button", {
    type: "button", className: "join", "aria-label": `Operator: ${OP_LABELS[g.op]}. Change it`,
    onclick: async () => {
      const op = await api.open({
        title: "Operator", value: g.op, describe: (o) => OP_LABELS[o],
        render: (draft, inner) => h("div", { className: "choices" }, K().OPS.map((o) => choice(`${o}  ${OP_LABELS[o]}`, null, () => { inner.set(o); inner.done(); }, o === draft))),
      });
      if (op && op !== g.op) { replace(g, resequence(g, index, op)); api.redraw(); }
    },
  }, OP_LABELS[g.op]);

  /* A number is typed in place; any other value is a button that opens the chooser. */
  const valueControl = (item, g, index, api, ctx, dice) => {
    if (item.t === "number") {
      return h("span", { className: "number-field" },
        h("input", { type: "text", inputMode: "decimal", value: item.value, "aria-label": "Number", spellcheck: false,
          oninput: (event) => { const n = Number(event.target.value); if (event.target.value.trim() !== "" && Number.isFinite(n)) { item.value = n; api.describe(); } event.target.classList.toggle("invalid", !Number.isFinite(n) || event.target.value.trim() === ""); } }),
        h("button", { type: "button", className: "variable", "aria-label": "Use a variable instead", title: "Use a variable instead", onclick: () => change(item, g, index, api, ctx, dice) }, "𝑥"));
    }
    return h("button", { type: "button", className: "value", onclick: () => change(item, g, index, api, ctx, dice) }, Editor.words.calculationTree({ t: "group", op: "+", items: [item] }));
  };
  const change = async (item, g, index, api, ctx, dice) => {
    const next = await chooseValue(api, ctx, { dice, current: item });
    if (next === undefined) return;
    g.items[index] = next.t === "calc" ? next.tree : next;
    api.redraw();
  };

  const tools = (g, index, api) => h("div", { className: "tools" },
    index < g.items.length - 1 ? h("button", { type: "button", title: "Bracket with the next one", "aria-label": "Bracket with the next one", onclick: () => { g.items.splice(index, 2, { t: "group", op: g.op, items: g.items.slice(index, index + 2) }); api.redraw(); } }, "( )") : null,
    g.items[index].t === "group" ? h("button", { type: "button", title: "Remove the brackets", onclick: () => { replace(g, resequence(g, -1, g.op, index)); api.redraw(); } }, "Unbracket") : null,
    h("button", { type: "button", title: "Remove", "aria-label": "Remove this value", onclick: () => { g.items.splice(index, 1); api.redraw(); } }, "✕"));

  const block = (g, api, ctx, dice, nested) => h("div", { className: nested ? "calc-group framed" : "calc-group" },
    g.items.flatMap((item, i) => [
      i ? opButton(g, i - 1, api) : null,
      h("div", { className: "calc-row" }, item.t === "group" ? block(item, api, ctx, dice, true) : valueControl(item, g, i, api, ctx, dice), tools(g, i, api)),
    ]),
    h("button", { type: "button", className: "add-part", onclick: () => { g.items.push({ t: "number", value: 0 }); api.redraw(); } }, "+ Add a value"));

  /* Text: kept as written, with its reason and a way back to the screen when it reads. */
  const textBox = (draft, api, label) => {
    const problem = h("small", { className: "bad" }, draft.reason ?? "");
    const back = h("button", { type: "button", onclick: () => { const tree = api.read(draft.text); if (tree.t !== "text") { replace(draft, tree); api.redraw(); } } }, label);
    const sync = () => { const tree = api.read(draft.text); problem.textContent = tree.t === "text" ? tree.reason : ""; back.disabled = tree.t === "text"; };
    const box = h("textarea", { className: "code", value: draft.text, spellcheck: false, rows: 3, "aria-label": "As written in the file",
      oninput: (event) => { draft.text = event.target.value; draft.reason = ""; sync(); api.describe(); } });
    sync();
    return h("div", { className: "as-text" }, box, problem, back);
  };

  const calculation = (draft, api, { ctx, dice = false } = {}) => {
    const read = (text) => K().read(text);
    if (draft.t === "text") return textBox(draft, Object.assign(Object.create(api), { read }), "Show as values");
    return h("div", { className: "calculation-screen" }, block(draft, api, ctx, dice, false),
      h("button", { type: "button", className: "as-text-switch", onclick: () => { replace(draft, { t: "text", text: K().write(draft) ?? "", reason: "" }); api.redraw(); } }, "Edit as text"));
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { calculation, chooseValue, calculationLevel, textBox, choice, replace });
})();
