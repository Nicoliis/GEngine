/* The calculation screen and the value chooser (spec 003 US5).
     Editor.screens.calculation(draft, api, { ctx, dice })   values and operators in order; brackets are groups
     Editor.screens.chooseValue(api, ctx, { dice, current }) -> Promise<value | undefined>
   The chooser is where a variable is discovered: stats, item counts, the turn, runs, remembered values,
   a plain number or a whole calculation. A sequence is restructured by writing it out and reading it back
   through the engine's own reader, so precedence is always the engine's.
   Drawn by editor/elements/popups/ (choices, new-remembered, calculation, calc-group, text-box). */
(() => {
  const K = () => Editor.calculation;
  const OP_LABELS = { "+": "plus", "-": "minus", "*": "times", "/": "divided by", "%": "remainder after dividing by" };
  const seek = (ctx, kind, options) => (ctx?.seek ?? Editor.seek)(kind, options);
  const replace = (target, next) => { for (const key of Object.keys(target)) delete target[key]; Object.assign(target, structuredClone(next)); };

  /* ---------- the value chooser ---------- */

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
    render: (draft, api) => Editor.ui.mount("popups/new-remembered", { draft, api, keepers: keepers() }),
  });

  /* One section per kind of value; each button finishes the chooser with its value. */
  const chooserBody = (inner, ctx, dice) => {
    const pick = (value) => { if (value.t === "stat") Editor.lines?.used("stat", value.name); if (value.t === "remembered") Editor.lines?.used("value", value.name); inner.set(value); inner.done(); };
    const choice = (label, about, onclick) => ({ label, about, pick: onclick });
    return Editor.ui.mount("popups/choices", { sections: [
      { group: "A number", options: [choice("A number", "Typed in place, such as 4", () => pick({ t: "number", value: 0 }))] },
      { group: "Stats", options: [
        ...stats().map((stat) => choice(stat.display, `The player's ${stat.display} now · ${usesOf("stat", stat.name)}`, () => pick({ t: "stat", name: stat.name }))),
        choice("+ New stat…", "Name it here; it is set up right after", async () => {
          const found = await seek(ctx, "stat", {});
          if (found) pick({ t: "stat", name: String(found.name).split("/").pop() });
        }),
      ] },
      { group: "Things carried", options: [choice("How many of an item…", "The number of an item the player carries", async () => {
        const found = await seek(ctx, "item", {});
        if (found) pick({ t: "count", item: found.name });
      })] },
      { group: "This run", options: [
        choice("The turn number", "How many turns have passed", () => pick({ t: "turn" })),
        choice("The number of runs", "How many times the story was played before", () => pick({ t: "runs" })),
      ] },
      { group: "Remembered values", options: [
        ...remembered().map((name) => choice(name, `A value kept earlier · ${usesOf("value", name)}`, () => pick({ t: "remembered", name }))),
        choice("+ New remembered value…", "Name it and choose where it is first kept", async () => {
          const made = await newRemembered(inner);
          if (!made) return;
          inner.keep({ path: made.where.path, apply: (doc) => keepIn(doc, made.where, made.name, made.value) });
          pick({ t: "remembered", name: made.name });
        }),
      ] },
      dice ? { group: "Dice", options: [choice("A roll of dice", "Such as 1d6, rolled when it is used", () => pick({ t: "dice", count: 1, sides: 6 }))] } : null,
      { group: "A calculation", options: [choice("A calculation…", "Values joined with plus, minus, times…", async () => {
        const tree = await inner.open(calculationLevel(K().read(""), ctx, dice));
        if (tree !== undefined) pick({ t: "calc", tree });
      })] },
    ] });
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

  /* The operator between two values, chosen in a level of its own. */
  const pickOperator = async (g, index, api) => {
    const op = await api.open({
      title: "Operator", value: g.op, describe: (o) => OP_LABELS[o],
      render: (draft, inner) => Editor.ui.mount("popups/choices", { sections: [{ bare: true, options: K().OPS.map((o) => ({ label: `${o}  ${OP_LABELS[o]}`, about: null, on: o === draft, pick: () => { inner.set(o); inner.done(); } })) }] }),
    });
    if (op && op !== g.op) { replace(g, resequence(g, index, op)); api.redraw(); }
  };

  /* Any value but a number is changed through the value chooser. */
  const changeValue = async (item, g, index, api, ctx, dice) => {
    const next = await chooseValue(api, ctx, { dice, current: item });
    if (next === undefined) return;
    g.items[index] = next.t === "calc" ? next.tree : next;
    api.redraw();
  };

  /* Text: kept as written, with its reason and a way back to the screen when it reads. */
  const textBox = (draft, api, label) => Editor.ui.mount("popups/text-box", { draft, api, label });

  const calculation = (draft, api, { ctx, dice = false } = {}) => {
    const read = (text) => K().read(text);
    if (draft.t === "text") return textBox(draft, Object.assign(Object.create(api), { read }), "Show as values");
    return Editor.ui.mount("popups/calculation", { draft, api, ctx, dice });
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { calculation, chooseValue, calculationLevel, textBox, replace, OP_LABELS, resequence, pickOperator, changeValue });
})();
