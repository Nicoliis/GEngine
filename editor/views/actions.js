/* The Actions view: what the player can do here, and every list of steps the document has
   (each time the player enters, when used, when chosen...). Each step is one effect, or an "only if" branch. */
(() => {
  const { pick, norm } = Engine;
  const { h, keyOf, put, number, row, button, input, area, raw, names } = Editor.Controls;

  const WORDS = {
    say: "💬 Say", stats: "📊 Add or take away", set: "🎚️ Set to", gain: "🎁 Give", lose: "🗑️ Take", learn: "📜 Teach",
    go: "🚶 Go to", return: "↩️ Leave the scene", open: "🔓 Unlock the way to", close: "🔒 Block the way to",
    connect: "🔗 Connect places", flag: "🚩 Remember", unflag: "🏳️ Forget", let: "📝 Keep a value", unlock: "⭐ Remember forever",
    end: "🏁 End the story", if: "❓ Only if…",
  };
  const word = (verb) => WORDS[norm(verb)] ?? verb;
  const VERBS = ["say", "stats", "set", "gain", "lose", "learn", "go", "return", "open", "close", "connect", "flag", "unflag", "let", "unlock", "end"];
  const START = { say: "", stats: {}, set: {}, gain: "", lose: "", learn: "", go: "", return: true, open: "", close: "", connect: [], flag: "", unflag: "", let: {}, unlock: "", end: "" };
  const ACTIONS = new Set(["game", "location", "scene"]);
  const trailOf = (trail) => JSON.stringify(trail);
  const opened = new Set(); /* action objects whose card is open, and "<index>:blocked" rows asked for */
  const shown = new WeakMap(); /* lists of steps the author asked for, per document */

  /* Write a stat-seeker choice { name, mode, amount } into list[i], a "stats" or "set" step (research R8).
     replacing: the name the choice replaces in that step, if any. */
  Editor.applyStatChoice = (list, i, { name, mode, amount }, replacing) => {
    const verb = mode === "set" ? "set" : "stats";
    const effect = list[i];
    const own = Object.keys(effect).find((key) => ["stats", "set"].includes(norm(key)));
    const map = effect[own];
    if (replacing !== undefined) delete map[keyOf(map, replacing)];
    if (norm(own) === verb) { map[keyOf(map, name)] = amount; return list; }
    if (!Object.keys(map).length) { delete effect[own]; effect[verb] = { [name]: amount }; return list; }
    const only = (step) => step && typeof step === "object" && Object.keys(step).length === 1 && norm(Object.keys(step)[0]) === verb;
    const next = only(list[i + 1]) ? list[i + 1] : only(list[i - 1]) ? list[i - 1] : null;
    if (next) { const inside = next[Object.keys(next)[0]]; inside[keyOf(inside, name)] = amount; }
    else list.splice(i + 1, 0, { [verb]: { [name]: amount } });
    return list;
  };

  const SEEK = { gain: "item", lose: "item", learn: "lore", go: "place", open: "place", close: "place", connect: "place", flag: "flag", unflag: "flag", unlock: "unlock" };

  const build = (ctx) => {
    const condition = (value, set, trail, placeholder) => Editor.Controls.condition(value, set, trail, ctx, placeholder);
    const chooser = (kind, current, apply) => Editor.Controls.chooser(kind, current, apply, ctx);

    /* { nerve: -1 } as rows of name and amount. For stats, each row can be chosen with the stat-seeker. */
    const amounts = (value, set, stat) => {
      const rows = Object.entries(value);
      const write = () => set(Object.fromEntries(rows.filter(([name]) => name)));
      const box = h("div", { className: "amounts" });
      const seek = async (i) => {
        const [name, amount] = rows[i] ?? ["", stat.mode === "set" ? 0 : 1];
        const result = await ctx.seek("stat", { current: name, mode: stat.mode, amount });
        if (result) stat.apply(result, i < rows.length ? name : undefined);
      };
      const draw = () => box.replaceChildren(
        ...rows.map((pair, i) => h("div", { className: "pair" },
          input(pair[0], (text) => { pair[0] = text.trim(); write(); }, { placeholder: "name", list: "stat-names", "aria-label": "Name" }),
          input(pair[1], (text) => { pair[1] = number(text); write(); }, { placeholder: "-1, 2, -1d4", "aria-label": "Amount" }),
          stat && button("Choose…", () => seek(i), "Choose the stat and the amount"),
          button("✕", () => { rows.splice(i, 1); write(); draw(); }, "Remove"))),
        stat ? button("+ Choose a stat…", () => seek(rows.length)) : button("+ value", () => { rows.push(["", 1]); draw(); }),
      );
      draw();
      return box;
    };

    /* The control for one verb of a step. stat: { mode, apply(result, replacing) } for stats and set. */
    const control = (verb, holder, name, refresh = () => {}, stat = null) => {
      const value = holder[name];
      const set = (next) => { holder[name] = next; ctx.changed(); refresh(); };
      const simple = value === null || typeof value !== "object";
      const isMap = !simple && !Array.isArray(value);
      if (verb === "say" && simple) return area(value, set, { "aria-label": "What to say" });
      if (["stats", "set"].includes(verb) && isMap) return amounts(value, set, stat);
      if (["gain", "lose"].includes(verb) && isMap) return amounts(value, set, null);
      if (SEEK[verb] && ["gain", "lose", "learn", "go", "open", "close", "connect"].includes(verb) && (simple || Array.isArray(value))) {
        const list = Array.isArray(value) || verb === "connect";
        return h("div", { className: "pair" }, names(value, set, list),
          chooser(SEEK[verb], value, ({ name: chosen }) => {
            set(list ? [...Engine.toList(value), chosen] : chosen);
            ctx.redraw();
          }));
      }
      if (["flag", "unflag", "unlock"].includes(verb) && simple)
        return h("div", { className: "pair" }, input(value, set, { "aria-label": word(verb) }),
          chooser(SEEK[verb], value, ({ name: chosen }) => { set(chosen); ctx.redraw(); }));
      if (verb === "return") return h("span", { className: "note" }, "Leaves the scene.");
      if (verb === "end" && simple) return area(value, set, { placeholder: "What the last page says", "aria-label": "What the last page says" });
      return raw(value, (next) => set(next ?? ""));
    };

    /* A step in plain words. */
    const sentence = (effect) => (effect && typeof effect === "object"
      ? Object.entries(effect).map(([key, value]) => Editor.words.effect(key, value)).join(" · ")
      : Editor.words.effect("say", effect ?? ""));

    /* Every verb of one step (list[0], a copy inside its pop-up), with the controls of the detailed view. */
    const stepDetail = (list, api) => {
      const inner = build({ ...ctx, changed: () => api.describe(), redraw: () => api.redraw() });
      const effect = list[0];
      if (typeof effect !== "object" || effect === null)
        return h("div", { className: "verbs" }, h("div", { className: "verb" }, h("b", {}, word("say")),
          area(effect, (text) => { list[0] = text; api.describe(); }, { "aria-label": "What to say" })));
      const stat = (key) => ({
        mode: norm(key) === "set" ? "set" : "add",
        apply: (result, replacing) => { Editor.applyStatChoice(list, 0, result, replacing); api.redraw(); },
      });
      return h("div", { className: "verbs" }, list.flatMap((step) => Object.keys(step).map((key) =>
        h("div", { className: "verb" }, h("b", {}, word(key)),
          inner.control(norm(key), step, key, () => api.describe(), step === effect && ["stats", "set"].includes(norm(key)) ? stat(key) : null)))));
    };

    /* holder[name] is a list of effects, one effect, or a sentence to say. Its shape is kept. */
    const effects = (holder, name, trail) => {
      const current = holder[name];
      const single = current !== undefined && !Array.isArray(current);
      const list = current === undefined || current === "" ? [] : single ? [current] : current;
      const commit = () => {
        if (!list.length) delete holder[name];
        else holder[name] = single && list.length === 1 ? list[0] : list;
        ctx.changed();
      };
      const redraw = () => { commit(); ctx.redraw(); };
      const at = (i) => (single ? trail : [...trail, i]);

      const move = (i, by) => { [list[i], list[i + by]] = [list[i + by], list[i]]; redraw(); };
      const tools = (i) => [
        i > 0 && button("↑", () => move(i, -1), "Move up"),
        i < list.length - 1 && button("↓", () => move(i, 1), "Move down"),
        button("✕", () => { list.splice(i, 1); redraw(); }, "Remove"),
      ];

      /* A step is its sentence; tapping it opens its detail in a pop-up (spec 003). A branch keeps its shape:
         its condition field, then its "then" and "else" steps, each a sentence too. */
      const items = list.map((effect, i) => {
        if (effect && typeof effect === "object" && pick(effect, "if") !== undefined) {
          const ifKey = keyOf(effect, "if");
          return h("div", { className: "effect branch", "data-trail": trailOf(at(i)) },
            h("div", { className: "pair" }, h("b", {}, word("if")),
              condition(effect[ifKey], (text) => { effect[ifKey] = text ?? ""; ctx.changed(); }, [...at(i), ifKey], "Only if"),
              h("div", { className: "tools" }, tools(i))),
            h("div", { className: "then" }, h("small", {}, "then"), effects(effect, keyOf(effect, "then"), [...at(i), keyOf(effect, "then")])),
            h("div", { className: "else" }, h("small", {}, "else"), effects(effect, keyOf(effect, "else"), [...at(i), keyOf(effect, "else")])),
            Object.keys(effect).filter((key) => !["if", "then", "else"].includes(norm(key)))
              .map((key) => h("div", { className: "pair" }, h("b", {}, key), control(norm(key), effect, key))));
        }
        return h("div", { className: "effect step", "data-trail": trailOf(at(i)) },
          h("button", { type: "button", className: "summary step-open", "aria-label": `${sentence(effect)}. Change it`, onclick: () => openStep(i) }, sentence(effect)),
          h("div", { className: "tools" }, tools(i)));
      });

      /* The detail of one step, in its own pop-up: Done puts it back (one undo entry), Cancel keeps the step as it
         was; a step just added and cancelled is not kept. */
      const openStep = async (i, fresh = false) => {
        const result = await Editor.popup.open({
          title: word(Object.keys(list[i] && typeof list[i] === "object" ? list[i] : { say: "" })[0] ?? "say"),
          value: { list: [list[i]] },
          describe: (draft) => draft.list.map(sentence).join(" · "),
          render: (draft, api) => stepDetail(draft.list, api),
        });
        if (result === undefined) { if (fresh) { list.splice(i, 1); redraw(); } return; }
        if (JSON.stringify(result.list) === JSON.stringify([list[i]])) return;
        list.splice(i, 1, ...result.list);
        redraw();
      };

      const add = h("select", {
        className: "add",
        "aria-label": "Add a step",
        onchange: (event) => {
          const verb = event.target.value;
          list.push(verb === "if" ? { if: "true", then: [] } : { [verb]: structuredClone(START[verb]) });
          redraw();
          if (verb !== "if") openStep(list.length - 1, true);
        },
      }, h("option", { value: "" }, "+ Then what happens?"), [...VERBS, "if"].map((verb) => h("option", { value: verb }, word(verb))));
      return h("div", { className: "effects" }, items, add);
    };

    const actions = (meta) => {
      const key = keyOf(meta, "actions");
      if (meta[key] !== undefined && !Array.isArray(meta[key])) return raw(meta[key], (value) => put(meta, key, value));
      const list = meta[key] ?? [];
      const redraw = () => { put(meta, key, list.length ? list : undefined); ctx.redraw(); };
      const move = (i, by) => { [list[i], list[i + by]] = [list[i + by], list[i]]; redraw(); };

      return h("div", {},
        list.map((action, i) => {
          if (typeof action !== "object" || action === null) return raw(action, (value) => { list[i] = value ?? ""; ctx.changed(); });
          const field = (name, label, props) => row(label, input(action[keyOf(action, name)], (text) => put(action, name, text), props));
          const check = (name, label) => h("label", { className: "check" },
            h("input", { type: "checkbox", checked: Boolean(pick(action, name)), onchange: (event) => put(action, name, event.target.checked) }), label);
          const title = h("span", {}, String(pick(action, "label") ?? "") || "Unnamed action");
          return h("details", { className: "card", open: opened.has(action), "data-trail": trailOf([key, i]), ontoggle: (event) => (event.target.open ? opened.add(action) : opened.delete(action)) },
            h("summary", {}, title),
            row("Button text", input(action[keyOf(action, "label")], (text) => { title.textContent = text || "Unnamed action"; put(action, "label", text); })),
            h("div", { className: "row" }, h("span", {}, "Only if"),
              condition(action[keyOf(action, "if")], (text) => put(action, "if", text), [key, i, keyOf(action, "if")], "Only if")),
            /* No empty rows: the message for when it is not allowed appears once it is wanted. */
            pick(action, "blocked") !== undefined || opened.has(`${i}:blocked`)
              ? field("blocked", "Shown when not allowed", { placeholder: "empty: the action is hidden" })
              : h("button", { type: "button", className: "add-part", onclick: () => { opened.add(`${i}:blocked`); ctx.redraw(); } }, "+ Message when not allowed"),
            h("div", { className: "pair" }, check("once", "Only once"), check("free", "Does not use a turn"),
              h("span", { className: "grow" }),
              i > 0 && button("↑", () => move(i, -1), "Move up"),
              i < list.length - 1 && button("↓", () => move(i, 1), "Move down"),
              button("Delete action", () => { list.splice(i, 1); redraw(); })),
            h("small", {}, "What it does"),
            effects(action, keyOf(action, "do"), [key, i, keyOf(action, "do")]));
        }),
        button("+ Add an action", () => { const action = { label: "New action", do: [] }; opened.add(action); list.push(action); redraw(); }));
    };

    return { actions, effects, control };
  };

  /* The lists of steps this type of document understands. */
  const listsOf = (type) => Editor.schema.fields(type).filter((field) => field.role === "effects").map((field) => field.key);

  const render = (doc, ctx) => {
    const meta = doc.meta;
    const type = ctx.isGame ? "game" : String(pick(meta, "type") ?? "").toLowerCase();
    const { actions, effects } = build(ctx);
    if (!shown.has(doc)) shown.set(doc, new Set());
    const extra = shown.get(doc);
    const offered = listsOf(type);
    const present = Object.keys(meta).filter((key) => Engine.schema.isEffects(key));
    const lists = [...new Set([...offered.filter((key) => pick(meta, key) !== undefined || extra.has(key)), ...present.map((key) => offered.find((name) => norm(name) === norm(key)) ?? key)])];
    const absent = offered.filter((key) => !lists.some((name) => norm(name) === norm(key)));

    return h("div", { className: "page" },
      ACTIONS.has(type) && h("section", { className: "first" }, h("h3", {}, Editor.schema.label(type, "actions")), actions(meta)),
      lists.map((name) => {
        const key = keyOf(meta, name);
        return h("section", { "data-trail": trailOf([key]) }, h("h3", {}, Editor.schema.label(type, name)), effects(meta, key, [key]));
      }),
      absent.length > 0 && h("section", { className: "more" }, h("h3", {}, "Add more"),
        h("div", { className: "pills" }, absent.map((name) => button(`+ ${Editor.schema.label(type, name)}`, () => { extra.add(name); ctx.redraw(); })))));
  };

  Editor.views.register({
    id: "actions",
    label: "Actions",
    order: 3,
    applies: (doc, ctx) => {
      if (doc.error || ctx.type === "list") return false;
      const type = ctx.isGame ? "game" : String(pick(doc.meta, "type") ?? "").toLowerCase();
      return ACTIONS.has(type) || listsOf(type).length > 0 || Object.keys(doc.meta).some((key) => Engine.schema.isEffects(key));
    },
    render,
  });
})();
