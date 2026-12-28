/* The condition screen (spec 003 US1, US2, US4): checks as rows, connections between them, groups as frames.
     Editor.screens.condition(draft, api, { ctx, dice })
   Each check starts from its kind, and the kind decides its parts. The draft is changed in place and the level
   redrawn; the sentence at the top of the pop-up follows every change. A condition the screen cannot say is a
   text box with its reason, and "Edit as text" works both ways. Drawn by editor/elements/popups/ (condition,
   condition-group, check-row, row-tools, choices, text-box); this file knows what each part does. */
(() => {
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
    render: (draft, inner) => Editor.ui.mount("popups/choices", {
      sections: sections.map((section) => ({ group: section.group, options: section.options.map((o) => ({ label: o.label, about: o.about, on: o.value === draft, pick: () => { inner.set(o.value); inner.done(); } })) })),
    }),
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
  const changeKind = async (g, index, api, ctx) => {
    const check = g.items[index];
    const next = await pickKind(api, check.kind);
    if (next && next !== check.kind) { g.items[index] = await named(rekind(check, next), ctx); api.redraw(); }
  };

  /* ---------- the parts of a check, for editor/elements/popups/check-row.html ---------- */

  /* One side of a comparison: a number in place, anything else through the value chooser. */
  const side = (check, key, { api, ctx, dice, update, act }) => {
    const value = check[key];
    const choose = act(async () => {
      if (value.t === "calc") {
        const tree = await api.open(S().calculationLevel(value.tree, ctx, dice));
        if (tree !== undefined) { value.tree = tree; api.redraw(); }
        return;
      }
      const next = await S().chooseValue(api, ctx, { dice, current: value });
      if (next !== undefined) { check[key] = next.t === "calc" ? { t: "calc", tree: next.tree } : next; api.redraw(); }
    });
    if (value.t === "number") {
      return {
        number: true, value: value.value, label: key === "left" ? "Left number" : "Right number", choose: act(async () => {
          const next = await S().chooseValue(api, ctx, { dice, current: value });
          if (next !== undefined) { check[key] = next.t === "calc" ? { t: "calc", tree: next.tree } : next; api.redraw(); }
        }),
        typed: act((event, target) => {
          const n = Number(target.value);
          const ok = target.value.trim() !== "" && Number.isFinite(n);
          target.classList.toggle("invalid", !ok);
          if (ok) { value.value = n; update(); }
        }),
      };
    }
    return { choose, words: Editor.words.calculationTree(value.t === "calc" ? value.tree : { t: "group", op: "+", items: [value] }) };
  };

  const checkParts = (check, tools) => {
    const { api, ctx, update, act } = tools;
    if (check.kind === "compare") {
      return {
        compare: {
          left: side(check, "left", tools), right: side(check, "right", tools),
          op: {
            label: C().OPERATORS.find((o) => o.op === check.op)?.label ?? check.op,
            id: act(async () => {
              const op = await pickOne(api, "Comparison", [{ options: C().OPERATORS.map((o) => ({ value: o.op, label: o.label, about: `${o.op}` })) }], check.op);
              if (op) { check.op = op; api.redraw(); }
            }),
          },
        },
      };
    }
    if (check.kind === "remembered") {
      return {
        remembered: {
          name: check.name, value: check.value,
          typedName: act((event, target) => { check.name = target.value.trim(); update(); }),
          typedValue: act((event, target) => { check.value = target.value.trim(); check.quoted = !/^[\w./-]+$/.test(check.value); update(); }),
          ops: ["=", "!="].map((op) => ({ label: op === "=" ? "is" : "is not", on: check.op === op, id: act(() => { check.op = op; api.redraw(); }) })),
        },
      };
    }
    const arg = ARG_OF[check.kind];
    const value = check[arg];
    const [yes, no] = NEGATION[check.kind];
    return {
      name: {
        label: value ? `Name: ${value}` : "Choose a name", text: value || "Choose…",
        id: act(async () => {
          const found = await seek(ctx, SEEK_OF[check.kind], { current: value ?? "" });
          if (found) { check[arg] = found.name; api.redraw(); }
        }),
      },
      count: check.kind === "carrying" && {
        value: check.count ?? 1,
        typed: act((event, target) => {
          const n = Number(target.value);
          const ok = Number.isInteger(n) && n >= 1;
          target.classList.toggle("invalid", !ok);
          if (ok) { check.count = n; update(); }
        }),
      },
      negation: [[yes, false], [no, true]].map(([label, not]) => ({ label, on: Boolean(check.not) === not, id: act(() => { check.not = not; api.redraw(); }) })),
    };
  };

  /* ---------- connections and settings ---------- */

  /* Between two rows: the connection, with its words. Changing one restructures the group (Editor.condition.connect). */
  const connectionOf = (g, index, api, el) => {
    const about = C().CONNECTIONS.find((c) => c.join === g.join);
    return {
      join: g.join, short: (about?.about ?? "").split(":")[0],
      id: el.act(async () => {
        const join = await pickOne(api, "Connection", [{ options: C().CONNECTIONS.map((c) => ({ value: c.join, label: c.label, about: c.about })) }], g.join);
        if (join && join !== g.join) { S().replace(g, C().connect(g, index, join)); api.redraw(); }
      }),
    };
  };

  /* How the checks of a group combine, and the level that changes it. */
  const settingOf = (g) => {
    const name = C().settingOf(g);
    return {
      label: SETTINGS.find((s) => s.name === name)?.label ?? `${g.not ? "Not: " : ""}${C().CONNECTIONS.find((c) => c.join === g.join)?.about ?? g.join}`,
      pick: async (api) => {
        const next = await pickOne(api, "How they combine", [{ options: SETTINGS.map((s) => ({ value: s.name, label: s.label, about: s.about })) }], name);
        if (next) { S().replace(g, C().setting(g, next)); api.redraw(); }
      },
    };
  };

  const condition = (draft, api, { ctx, dice = false } = {}) => {
    if (draft.t === "text") return S().textBox(draft, Object.assign(Object.create(api), { read: (text) => C().read(text) }), "Show as checks");
    return Editor.ui.mount("popups/condition", { draft, api, ctx, dice });
  };

  Editor.screens = Object.assign(Editor.screens ?? {}, { condition, pickKind, named, freshCheck: fresh, kindLabel, changeKind, checkParts, connectionOf, settingOf });
})();
