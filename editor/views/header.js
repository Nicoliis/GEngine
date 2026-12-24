/* The Header view: the document's name, what it is, its prose, and its attributes in groups:
     Fixed      what this type of document is made of; always shown, with the engine's value when absent
     Optional   what it may also have; offered under "Add more" until added
     Your own   keys the engine does not read, kept as written
     Kept from before   keys of the type it was before, until removed
   The lists of steps (actions, on-enter, on-use...) live in the Actions view. */
(() => {
  const { pick, norm } = Engine;
  const { h, keyOf, put, number, show, button, input, area, select, raw, names } = Editor.Controls;
  const shown = new WeakMap(); /* optional keys the author asked for, per document */
  const asText = new WeakMap(); /* bag draws the author chose to edit as text, per document */
  const PLACE_KEYS = new Set(["adjacent", "exits", "entrance", "start"]);
  const MANY = new Set(["adjacent", "exits", "choices"]);

  /* Keys another view shows: the actions and every list of steps. */
  const elsewhere = (key) => norm(key) === "actions" || Engine.schema.isEffects(key);
  const knownAnywhere = (key) => Engine.schema.types().some((type) => Engine.schema.keys(type).some((field) => norm(field.key) === norm(key)));

  /* What the engine uses when the key is absent, in words. */
  const fallback = (field, meta) => {
    if (field.default === undefined) return "";
    if (norm(field.key) === "display") return pick(meta, "max") === undefined ? "number" : "bar";
    return String(field.default);
  };

  /* A /drawfrom( ) or /all( ) as words, with what is in the bag. */
  const bagPanel = (text, ctx) => {
    const { name, args } = Engine.parseCommand(text);
    const [bagName = "", ...rest] = args;
    const tags = rest.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => arg.split("=")[1].trim());
    const count = rest.find((arg) => !/^tag\s*=/i.test(arg));
    const how = { all: "Everything in", drawfrom: count ? `${count} drawn from` : "One drawn from", drawuniquefrom: count ? `${count} drawn, never twice, from` : "One drawn, never twice, from" }[name] ?? text;
    const bag = ctx.refs.bag?.(bagName, ctx.path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase());
    const members = (bag?.entries ?? []).filter(({ doc }) => !doc || tags.every((tag) => doc.tags.includes(norm(tag))));
    const label = ({ doc, value }) => {
      if (!doc) return value;
      const own = pick(doc.meta, "name");
      return typeof own === "string" && own && !own.includes("{{") ? own : Editor.pretty?.(doc.id) ?? doc.id;
    };
    return h("div", { className: "bag" },
      h("p", {}, "🎲 ", h("b", {}, how), " ", h("code", {}, bagName), tags.length > 0 && ` with the tag ${tags.join(", ")}`),
      bag ? h("div", { className: "chips" }, members.map((entry) => h("span", { className: "chip" }, label(entry))))
        : h("p", { className: "bad" }, `There is no folder or file called "${bagName}".`));
  };

  const render = (doc, ctx) => {
    const meta = doc.meta;
    const { isGame, fileName } = ctx;
    const type = isGame ? "game" : String(pick(meta, "type") ?? "").toLowerCase();
    if (!shown.has(doc)) shown.set(doc, new Set());
    if (!asText.has(doc)) asText.set(doc, new Set());
    const extra = shown.get(doc);
    const fields = Editor.schema.fields(type).filter((field) => !elsewhere(field.key) && (!isGame || norm(field.key) !== "name"));
    const present = (field) => pick(meta, field.key) !== undefined;

    const control = (field) => {
      const key = keyOf(meta, field.key);
      const value = meta[key];
      const set = (next) => put(meta, key, next);
      const simple = value === undefined || value === null || typeof value !== "object";
      const engine = fallback(field, meta);
      if (field.role === "condition" && simple) return Editor.Controls.condition(value, set, [key], ctx, "Empty: always");
      /* Few possible answers: a row of buttons, the engine's own choice marked when the key is absent. */
      if (field.role === "choice") {
        const current = show(value);
        const group = h("div", { className: "segmented", role: "group", "aria-label": field.label });
        for (const option of field.options.filter(Boolean)) {
          const isEngine = !current && option === engine;
          group.append(h("button", {
            type: "button", "aria-pressed": String(current === option || isEngine),
            onclick: () => { if (!(isEngine && !current)) set(option); ctx.redraw(); },
          }, option, isEngine && h("small", {}, " (engine)")));
        }
        return group;
      }
      if (field.role === "names" && simple) {
        if (Engine.isCommand(String(value ?? "")) && !asText.get(doc).has(key))
          return h("div", {}, bagPanel(String(value), ctx), button("Edit as text", () => { asText.get(doc).add(key); ctx.redraw(); }));
        const many = MANY.has(norm(field.key));
        return h("div", { className: "pair" }, names(value, set, Array.isArray(value)),
          PLACE_KEYS.has(norm(field.key)) && Editor.Controls.chooser("place", value, ({ name }) => {
            set(many ? [...Engine.toList(value), name] : name);
            ctx.redraw();
          }, ctx));
      }
      if (field.role === "names" && Array.isArray(value)) return names(value, set, true);
      if (field.role === "number" && simple) return input(value, (text) => set(number(text)), { placeholder: engine ? `engine uses: ${engine}` : "" });
      if (field.role === "raw" || !simple) return raw(value, set);
      if (String(value ?? "").includes("\n")) return area(value, set);
      return input(value, set, { placeholder: engine ? `engine uses: ${engine}` : "" });
    };

    const remove = (key) => button("✕", () => { delete meta[keyOf(meta, key)]; extra.delete(key); ctx.changed(); ctx.redraw(); }, "Remove");
    /* Every field is named by its label, for screen readers too. */
    const named = (node, label) => {
      const first = node.querySelector?.("input, select, textarea") ?? node;
      if (first.matches?.("input, select, textarea")) first.setAttribute("aria-label", label);
      return node;
    };
    const row = (field, removable) => h("div", { className: "row", "data-trail": JSON.stringify([keyOf(meta, field.key)]) },
      h("span", {}, field.label), h("div", { className: "pair field" }, named(control(field), field.label), removable && remove(field.key)), field.hint && h("small", {}, field.hint));

    const fixed = fields.filter((field) => field.group === "fixed");
    const optional = fields.filter((field) => field.group === "optional" && (present(field) || extra.has(field.key)));
    const absent = fields.filter((field) => field.group === "optional" && !present(field) && !extra.has(field.key));
    const known = new Set(["type", "name", ...fields.map((field) => norm(field.key))]);
    const leftover = Object.keys(meta).filter((key) => !known.has(norm(key)) && !elsewhere(key));
    const kept = leftover.filter(knownAnywhere);
    const own = leftover.filter((key) => !knownAnywhere(key));
    const freeRow = (key) => h("div", { className: "row", "data-trail": JSON.stringify([key]) },
      h("span", {}, key), h("div", { className: "pair field" }, named(raw(meta[key], (value) => put(meta, key, value)), key), remove(key)));

    const newName = h("input", { placeholder: "name of your own field", spellcheck: false, "aria-label": "Name of your own field" });
    const nameKey = keyOf(meta, "name");
    const section = (group, title, rows, note) => rows.length > 0 && h("section", { "data-group": group }, h("h3", {}, title), note && h("p", { className: "note" }, note), rows);

    return h("div", { className: "page" },
      !isGame && h("input", { className: "title", value: show(meta[nameKey]), placeholder: Editor.pretty?.(fileName) ?? fileName, title: "Name shown to players", "aria-label": "Name shown to players", "data-trail": JSON.stringify([nameKey]), oninput: (event) => put(meta, nameKey, event.target.value) }),
      !isGame && h("div", { className: "kinds", role: "group", "aria-label": "What it is" }, Editor.KINDS.filter((kind) => kind.type !== "list").map((kind) =>
        h("button", { type: "button", className: kind.type === type ? "on" : "", "aria-pressed": String(kind.type === type), title: kind.about, onclick: () => { put(meta, "type", kind.type); ctx.redraw(); } }, `${kind.icon} ${kind.label}`))),
      area(doc.body, (text) => { doc.body = text; ctx.changed(); }, { className: "prose", rows: Math.max(6, doc.body.length / 70 + 3), placeholder: isGame ? "What the title screen says…" : "Write here…", "aria-label": "Prose", "data-trail": '["body"]' }),
      h("small", {}, "{{name}} inserts a value · *italic* · **bold** · [[document]] makes a link"),
      section("fixed", "What it is made of", fixed.map((field) => row(field, false))),
      section("optional", "Also", optional.map((field) => row(field, true))),
      section("own", "Your own fields", own.map(freeRow)),
      section("kept", "Kept from before", kept.map(freeRow), "These belong to another kind of document. The game ignores them here; remove them when you are sure."),
      h("section", { className: "more" }, h("h3", {}, "Add more"),
        h("div", { className: "pills" }, absent.map((field) => button(`+ ${field.label}`, () => { extra.add(field.key); ctx.redraw(); }))),
        h("div", { className: "pair" }, newName, button("+ Add", () => {
          const name = newName.value.trim();
          if (!name || pick(meta, name) !== undefined) return;
          meta[name] = "value";
          ctx.changed();
          ctx.redraw();
        }))),
      !isGame && !type && !Object.keys(meta).length && h("p", {}, button("📋 Edit as a list of lines", () => { doc.asList = true; ctx.redraw(); })));
  };

  Editor.views.register({
    id: "header",
    label: "Header",
    order: 2,
    applies: (doc, ctx) => !doc.error && ctx.type !== "list",
    render,
  });
})();
