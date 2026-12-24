/* The condition screen (spec 003 US1, US2, US4): checks as rows, connections between them, groups as frames.
     Editor.screens.condition(draft, api, { ctx, dice })
   Each check starts from its kind, and the kind decides its parts. The draft is changed in place and the level
   redrawn; the sentence at the top of the pop-up follows every change. A condition the screen cannot say is a
   text box with its reason, and "Edit as text" works both ways. */
(() => {
  const h = (...args) => Editor.h(...args);
  const C = () => Editor.condition;
  const S = () => Editor.screens;
  const seek = (ctx, kind, options) => (ctx?.seek ?? Editor.seek)(kind, options);
  const ARG_OF = { flag: "name", carrying: "item", knows: "lore", visited: "place", at: "place", unlocked: "name", drawn: "doc" };
  const SEEK_OF = { flag: "flag", carrying: "item", knows: "lore", visited: "place", at: "place", unlocked: "unlock", drawn: "place" };
  const NEGATION = {
    flag: ["is set", "is not set"], unlocked: ["was unlocked", "was not unlocked"], carrying: ["carrying", "not carrying"],
    knows: ["knows", "does not know"], visited: ["has been", "has not been"], at: ["is there", "is not there"], drawn: ["is in this run", "is not in this run"],
  };
  const SETTINGS = [
    { name: "all", label: "All of these", about: "Every one is true (and)" }, { name: "any", label: "Any of these", about: "At least one is true (or)" },
    { name: "none", label: "None of these", about: "Not one is true" }, { name: "notAll", label: "Not all of these", about: "At least one is false" },
  ];

  /* ---------- a new check, and changing its kind ---------- */

  const fresh = (kind) => {
    if (kind === "compare") return { t: "check", kind, left: { t: "number", value: 0 }, op: ">=", right: { t: "number", value: 1 } };
    if (kind === "remembered") return { t: "check", kind, name: "", op: "=", value: "", quoted: false };
    return { t: "check", kind, [ARG_OF[kind]]: "", not: false, ...(kind === "carrying" ? { count: 1 } : {}) };
  };
  /* The parts both kinds have are kept: the name and "not". */
  const rekind = (check, kind) => {
    const next = fresh(kind);
    const oldArg = check[ARG_OF[check.kind]];
    if (ARG_OF[kind] && oldArg) next[ARG_OF[kind]] = oldArg;
    if ("not" in next && check.not) next.not = true;
    return next;
  };

  /* ---------- pickers: each opens a level and finishes with one tap ---------- */

  const pickOne = (api, title, sections, current, describe) => api.open({
    title, value: current, describe: describe ?? (() => ""),
    render: (draft, inner) => h("div", { className: "choices" }, sections.map((section) => h("section", {},
      section.group ? h("h3", {}, section.group) : null,
      section.options.map((o) => S().choice(o.label, o.about, () => { inner.set(o.value); inner.done(); }, o.value === draft))))),
  });

  const kindSections = () => {
    const groups = [];
    for (const k of C().KINDS) {
      let section = groups.find((g) => g.group === k.group);
      if (!section) groups.push((section = { group: k.group, options: [] }));
      section.options.push({ value: k.kind, label: k.label, about: k.about });
    }
    return groups;
  };
  const pickKind = (api, current) => pickOne(api, "Kind of check", kindSections(), current, (kind) => C().KINDS.find((k) => k.kind === kind)?.label ?? "Choose what to check");

  /* A new check that needs a name asks for it at once: one tap fewer. */
  const named = async (check, ctx) => {
    const arg = ARG_OF[check.kind];
    if (!arg || check[arg]) return check;
    const found = await seek(ctx, SEEK_OF[check.kind], {});
    if (found) check[arg] = found.name;
    return check;
  };

  const kindLabel = (kind) => C().KINDS.find((k) => k.kind === kind)?.label ?? kind;

  /* ---------- the parts of a check ---------- */

  const nameButton = (check, api, ctx) => {
    const arg = ARG_OF[check.kind];
    const value = check[arg];
    return h("button", { type: "button", className: "value name", "aria-label": `${value ? `Name: ${value}` : "Choose a name"}. Change it`,
      onclick: async () => {
        const found = await seek(ctx, SEEK_OF[check.kind], { current: value ?? "" });
        if (found) { check[arg] = found.name; api.redraw(); }
      } }, value || "Choose…");
  };

  /* A two-option choice: the positive and the negative. */
  const negation = (check, api) => {
    const [yes, no] = NEGATION[check.kind];
    const option = (label, not) => h("button", { type: "button", "aria-pressed": String(Boolean(check.not) === not), className: Boolean(check.not) === not ? "on" : "",
      onclick: () => { check.not = not; api.redraw(); } }, label);
    return h("div", { className: "segmented", role: "group", "aria-label": "Is or is not" }, option(yes, false), option(no, true));
  };

  const countBox = (check, api, update) => h("label", { className: "inline" }, "at least ",
    h("input", { type: "text", inputMode: "numeric", value: check.count ?? 1, "aria-label": "How many", spellcheck: false,
      oninput: (event) => { const n = Number(event.target.value); const ok = Number.isInteger(n) && n >= 1; event.target.classList.toggle("invalid", !ok); if (ok) { check.count = n; update(); } } }));

  /* One side of a comparison: a number in place, anything else through the value chooser. */
  const sideControl = (check, key, api, ctx, dice, update) => {
    const side = check[key];
    const choose = async () => {
      const next = await S().chooseValue(api, ctx, { dice, current: side });
      if (next !== undefined) { check[key] = next.t === "calc" ? { t: "calc", tree: next.tree } : next; api.redraw(); }
    };
    if (side.t === "number") {
      return h("span", { className: "number-field" },
        h("input", { type: "text", inputMode: "decimal", value: side.value, "aria-label": key === "left" ? "Left number" : "Right number", spellcheck: false,
          oninput: (event) => { const n = Number(event.target.value); const ok = event.target.value.trim() !== "" && Number.isFinite(n); event.target.classList.toggle("invalid", !ok); if (ok) { side.value = n; update(); } } }),
        h("button", { type: "button", className: "variable", title: "Use a variable instead", "aria-label": "Use a variable instead", onclick: choose }, "𝑥"));
    }
    if (side.t === "calc") {
      return h("button", { type: "button", className: "value", onclick: async () => {
        const tree = await api.open(S().calculationLevel(side.tree, ctx, dice));
        if (tree !== undefined) { side.tree = tree; api.redraw(); }
      } }, Editor.words.calculationTree(side.tree));
    }
    return h("button", { type: "button", className: "value", onclick: choose }, Editor.words.calculationTree({ t: "group", op: "+", items: [side] }));
  };

  const operatorButton = (check, api) => h("button", { type: "button", className: "operator",
    onclick: async () => {
      const op = await pickOne(api, "Comparison", [{ options: C().OPERATORS.map((o) => ({ value: o.op, label: o.label, about: `${o.op}` })) }], check.op);
      if (op) { check.op = op; api.redraw(); }
    } }, C().OPERATORS.find((o) => o.op === check.op)?.label ?? check.op);

  const rememberedParts = (check, api, update) => [
    h("input", { type: "text", value: check.name, placeholder: "name, such as origin", "aria-label": "Remembered value", spellcheck: false, oninput: (event) => { check.name = event.target.value.trim(); update(); } }),
    h("div", { className: "segmented", role: "group", "aria-label": "Is or is not" }, ["=", "!="].map((op) => h("button", { type: "button", className: check.op === op ? "on" : "", "aria-pressed": String(check.op === op), onclick: () => { check.op = op; api.redraw(); } }, op === "=" ? "is" : "is not"))),
    h("input", { type: "text", value: check.value, placeholder: "a document or a text", "aria-label": "Value", spellcheck: false,
      oninput: (event) => { check.value = event.target.value.trim(); check.quoted = !/^[\w./-]+$/.test(check.value); update(); } }),
  ];

  const parts = (check, api, ctx, dice, update) => {
    if (check.kind === "compare") return [sideControl(check, "left", api, ctx, dice, update), operatorButton(check, api), sideControl(check, "right", api, ctx, dice, update)];
    if (check.kind === "remembered") return rememberedParts(check, api, update);
    return [nameButton(check, api, ctx), check.kind === "carrying" ? countBox(check, api, update) : null, negation(check, api)];
  };

  /* ---------- rows, connections and groups ---------- */

  const rowTools = (g, index, api, parent) => {
    const item = g.items[index];
    const next = g.items[index + 1];
    const tool = (label, title, onclick, disabled = false) => h("button", { type: "button", title, "aria-label": title, disabled, onclick: () => { onclick(); api.redraw(); } }, label);
    return h("div", { className: "tools" },
      tool("↑", "Move up", () => g.items.splice(index - 1, 2, item, g.items[index - 1]), index === 0),
      tool("↓", "Move down", () => g.items.splice(index, 2, next, item), !next),
      next ? tool("⧉", "Group with the next one", () => S().replace(g, C().wrap(g, index))) : null,
      next?.t === "group" ? tool("↘", "Move into the group below", () => { g.items.splice(index, 1); next.items.unshift(item); }) : null,
      parent ? tool("↖", "Move out of this group", () => { g.items.splice(index, 1); parent.g.items.splice(parent.index + 1, 0, item); if (!g.items.length) parent.g.items.splice(parent.index, 1); }) : null,
      tool("✕", "Remove", () => g.items.splice(index, 1)));
  };

  const checkRow = (g, index, api, ctx, dice, parent) => {
    const check = g.items[index];
    const words = h("small", { className: "words" }, Editor.words.node(Editor.words.check(check)));
    const update = () => { words.replaceChildren(Editor.words.node(Editor.words.check(check))); api.describe(); };
    const kind = h("button", { type: "button", className: "kind", "aria-label": `Kind: ${kindLabel(check.kind)}. Change it`,
      onclick: async () => {
        const next = await pickKind(api, check.kind);
        if (next && next !== check.kind) { g.items[index] = await named(rekind(check, next), ctx); api.redraw(); }
      } }, kindLabel(check.kind));
    return h("div", { className: "check-row" }, h("div", { className: "check-parts" }, kind, parts(check, api, ctx, dice, update)), words, rowTools(g, index, api, parent));
  };

  /* Between two rows: the connection, with its words. Changing one restructures the group (Editor.condition.connect). */
  const connection = (g, index, api) => {
    const about = C().CONNECTIONS.find((c) => c.join === g.join);
    const short = (about?.about ?? "").split(":")[0];
    return h("button", { type: "button", className: "join", "aria-label": `Connection: ${g.join}, ${short}. Change it`,
      onclick: async () => {
        const join = await pickOne(api, "Connection", [{ options: C().CONNECTIONS.map((c) => ({ value: c.join, label: c.label, about: c.about })) }], g.join);
        if (join && join !== g.join) { S().replace(g, C().connect(g, index, join)); api.redraw(); }
      } }, h("strong", {}, g.join), " ", h("small", {}, short));
  };

  const settingButton = (g, api) => {
    const name = C().settingOf(g);
    const label = SETTINGS.find((s) => s.name === name)?.label ?? `${g.not ? "Not: " : ""}${C().CONNECTIONS.find((c) => c.join === g.join)?.about ?? g.join}`;
    return h("button", { type: "button", className: "setting", "aria-label": `${label}. Change it`,
      onclick: async () => {
        const next = await pickOne(api, "How they combine", [{ options: SETTINGS.map((s) => ({ value: s.name, label: s.label, about: s.about })) }], name);
        if (next) { S().replace(g, C().setting(g, next)); api.redraw(); }
      } }, label);
  };

  const adders = (g, api, ctx) => h("div", { className: "adders" },
    h("button", { type: "button", className: "add-part", onclick: async () => {
      const kind = await pickKind(api, null);
      if (kind) { g.items.push(await named(fresh(kind), ctx)); api.redraw(); }
    } }, "+ Add a condition"),
    h("button", { type: "button", className: "add-part", onclick: async () => {
      const kind = await pickKind(api, null);
      if (kind) { g.items.push(C().group(g.join === "and" ? "or" : "and", [await named(fresh(kind), ctx)])); api.redraw(); }
    } }, "+ Add a group"));

  /* A group: its rows with connections between them; nested groups are framed, with their setting and "Ungroup". */
  const groupBlock = (g, api, ctx, dice, parent) => {
    const rows = g.items.flatMap((item, i) => [
      i ? connection(g, i - 1, api) : null,
      item.t === "group"
        ? h("div", { className: "group-row" }, groupBlock(item, api, ctx, dice, { g, index: i }), rowTools(g, i, api, parent))
        : item.t === "check" ? checkRow(g, i, api, ctx, dice, parent) : h("p", { className: "words" }, item.text ?? ""),
    ]);
    const head = parent ? h("div", { className: "group-head" }, settingButton(g, api),
      h("button", { type: "button", onclick: () => { S().replace(parent.g, C().unwrap(parent.g, parent.index)); api.redraw(); } }, "Ungroup")) : null;
    return h("div", { className: parent ? "cond-group framed" : "cond-group" }, head, rows, adders(g, api, ctx));
  };

  const condition = (draft, api, { ctx, dice = false } = {}) => {
    if (draft.t === "text") return S().textBox(draft, Object.assign(Object.create(api), { read: (text) => C().read(text) }), "Show as checks");
    return h("div", { className: "condition-screen" },
      draft.items.length > 1 ? h("div", { className: "group-head" }, settingButton(draft, api)) : null,
      groupBlock(draft, api, ctx, dice, null),
      h("button", { type: "button", className: "as-text-switch", onclick: () => { S().replace(draft, { t: "text", text: C().write(draft) ?? "", reason: "" }); api.redraw(); } }, "Edit as text"));
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { condition });
})();
