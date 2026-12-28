/* The Actions view: what the player can do here, and every list of steps the document has
   (each time the player enters, when used, when chosen...). Each step is one effect, or an "only if" branch.
   This file holds what the view knows; its elements are in editor/elements/views/. */
(() => {
  const { pick, norm } = Engine;
  const { keyOf, put, button, input, area, raw, names } = Editor.Controls;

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

  /* What the elements of this view share for one context (editor/elements/views/actions.html, action-list.html,
     action.html, effects.html, step-detail.html, amounts.html). */
  const build = (ctx) => {
    const kit = { ctx, word, VERBS, START, trailOf, opened };

    /* The control for one verb of a step, as a node. stat: { mode, apply(result, replacing) } for stats and set. */
    kit.control = (verb, holder, name, refresh = () => {}, stat = null) => {
      const value = holder[name];
      const set = (next) => { holder[name] = next; ctx.changed(); refresh(); };
      const simple = value === null || typeof value !== "object";
      const isMap = !simple && !Array.isArray(value);
      const chooser = (kind, current, apply) => Editor.Controls.chooser(kind, current, apply, ctx);
      if (verb === "say" && simple) return area(value, set, { "aria-label": "What to say" });
      if (["stats", "set"].includes(verb) && isMap) return Editor.ui.mount("views/amounts", { value, set, stat, ctx });
      if (["gain", "lose"].includes(verb) && isMap) return Editor.ui.mount("views/amounts", { value, set, stat: null, ctx });
      if (SEEK[verb] && ["gain", "lose", "learn", "go", "open", "close", "connect"].includes(verb) && (simple || Array.isArray(value))) {
        const list = Array.isArray(value) || verb === "connect";
        return Editor.Controls.pair(names(value, set, list),
          chooser(SEEK[verb], value, ({ name: chosen }) => {
            set(list ? [...Engine.toList(value), chosen] : chosen);
            ctx.redraw();
          }));
      }
      if (["flag", "unflag", "unlock"].includes(verb) && simple)
        return Editor.Controls.pair(input(value, set, { "aria-label": word(verb) }),
          chooser(SEEK[verb], value, ({ name: chosen }) => { set(chosen); ctx.redraw(); }));
      if (verb === "return") return Editor.Controls.note("Leaves the scene.");
      if (verb === "end" && simple) return area(value, set, { placeholder: "What the last page says", "aria-label": "What the last page says" });
      return raw(value, (next) => set(next ?? ""));
    };

    /* A step in plain words. */
    kit.sentence = (effect) => (effect && typeof effect === "object"
      ? Object.entries(effect).map(([key, value]) => Editor.words.effect(key, value)).join(" · ")
      : Editor.words.effect("say", effect ?? ""));

    /* Every verb of one step (list[0], a copy inside its pop-up), with the controls of the detailed view. */
    kit.stepDetail = (list, api) => Editor.ui.mount("views/step-detail", { list, api, kit: build({ ...ctx, changed: () => api.describe(), redraw: () => api.redraw() }) });

    /* holder[name] is a list of effects, one effect, or a sentence to say. Its shape is kept. */
    kit.effects = (holder, name, trail) => ({ holder, name, trail, kit });

    /* The detail of one step, in its own pop-up: Done puts it back (one undo entry), Cancel keeps the step as it
       was; a step just added and cancelled is not kept. */
    kit.openStep = async (list, i, redraw, fresh = false) => {
      const result = await Editor.popup.open({
        title: word(Object.keys(list[i] && typeof list[i] === "object" ? list[i] : { say: "" })[0] ?? "say"),
        value: { list: [list[i]] },
        describe: (draft) => draft.list.map(kit.sentence).join(" · "),
        render: (draft, api) => kit.stepDetail(draft.list, api),
      });
      if (result === undefined) { if (fresh) { list.splice(i, 1); redraw(); } return; }
      if (JSON.stringify(result.list) === JSON.stringify([list[i]])) return;
      list.splice(i, 1, ...result.list);
      redraw();
    };

    /* The actions: as written when they are not a list, else one card each. */
    kit.actions = (meta) => {
      const key = keyOf(meta, "actions");
      if (meta[key] !== undefined && !Array.isArray(meta[key])) return { raw: raw(meta[key], (value) => put(meta, key, value)) };
      return { list: { meta, key, kit } };
    };

    return kit;
  };

  /* The lists of steps this type of document understands. */
  const listsOf = (type) => Editor.schema.fields(type).filter((field) => field.role === "effects").map((field) => field.key);

  /* What the view shows; editor/elements/views/actions.html draws it. */
  const page = (doc, ctx) => {
    const meta = doc.meta;
    const type = ctx.isGame ? "game" : String(pick(meta, "type") ?? "").toLowerCase();
    const kit = build(ctx);
    if (!shown.has(doc)) shown.set(doc, new Set());
    const extra = shown.get(doc);
    const offered = listsOf(type);
    const present = Object.keys(meta).filter((key) => Engine.schema.isEffects(key));
    const lists = [...new Set([...offered.filter((key) => pick(meta, key) !== undefined || extra.has(key)), ...present.map((key) => offered.find((name) => norm(name) === norm(key)) ?? key)])];
    const absent = offered.filter((key) => !lists.some((name) => norm(name) === norm(key)));
    return {
      actions: ACTIONS.has(type) ? { title: Editor.schema.label(type, "actions"), ...kit.actions(meta) } : null,
      lists: lists.map((name) => {
        const key = keyOf(meta, name);
        return { trail: trailOf([key]), title: Editor.schema.label(type, name), effects: kit.effects(meta, key, [key]) };
      }),
      absent: absent.map((name) => button(`+ ${Editor.schema.label(type, name)}`, () => { extra.add(name); ctx.redraw(); })),
    };
  };
  Editor.actionsView = { page };

  Editor.views.register({
    id: "actions",
    label: "Actions",
    order: 3,
    applies: (doc, ctx) => {
      if (doc.error || ctx.type === "list") return false;
      const type = ctx.isGame ? "game" : String(pick(doc.meta, "type") ?? "").toLowerCase();
      return ACTIONS.has(type) || listsOf(type).length > 0 || Object.keys(doc.meta).some((key) => Engine.schema.isEffects(key));
    },
    render: (doc, ctx) => Editor.ui.mount("views/actions", { doc, ctx }),
  });
})();
