/* The Header view: the document's name, what it is, its prose, and its attributes in groups:
     Fixed      what this type of document is made of; always shown, with the engine's value when absent
     Optional   what it may also have; offered under "Add more" until added
     Your own   keys the engine does not read, kept as written
     Kept from before   keys of the type it was before, until removed
   The lists of steps (actions, on-enter, on-use...) live in the Actions view.
   This file works out the groups and their controls; editor/elements/views/header.html draws them. */
(() => {
  const { pick, norm } = Engine;
  const { keyOf, put, number, show, button, input, area, raw, names } = Editor.Controls;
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
  const bagOf = (text, ctx) => {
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
    return { how, bagName, tags: tags.length ? ` with the tag ${tags.join(", ")}` : "", exists: Boolean(bag), members: members.map(label) };
  };

  /* What the view shows, in groups; editor/elements/views/header.html draws it. Each control is a node from
     Editor.Controls, named by its field's label (for screen readers too). */
  const sheet = (doc, ctx) => {
    const meta = doc.meta;
    const { isGame, fileName } = ctx;
    const type = isGame ? "game" : String(pick(meta, "type") ?? "").toLowerCase();
    if (!shown.has(doc)) shown.set(doc, new Set());
    if (!asText.has(doc)) asText.set(doc, new Set());
    const extra = shown.get(doc);
    const fields = Editor.schema.fields(type).filter((field) => !elsewhere(field.key) && (!isGame || norm(field.key) !== "name"));
    const present = (field) => pick(meta, field.key) !== undefined;

    /* One field's control: { node } a control, { choice } a row of buttons, or { bag } a bag in words. */
    const control = (field) => {
      const key = keyOf(meta, field.key);
      const value = meta[key];
      const set = (next) => put(meta, key, next);
      const simple = value === undefined || value === null || typeof value !== "object";
      const engine = fallback(field, meta);
      const label = field.label;
      if (field.role === "condition" && simple) return { node: Editor.Controls.condition(value, set, [key], ctx, label) };
      /* Few possible answers: a row of buttons, the engine's own choice marked when the key is absent. */
      if (field.role === "choice") {
        const current = show(value);
        return {
          choice: {
            label,
            options: field.options.filter(Boolean).map((option) => {
              const isEngine = !current && option === engine;
              return { option, pressed: current === option || isEngine, isEngine, pick: () => { if (!(isEngine && !current)) set(option); ctx.redraw(); } };
            }),
          },
        };
      }
      if (field.role === "names" && simple) {
        if (Engine.isCommand(String(value ?? "")) && !asText.get(doc).has(key))
          return { bag: bagOf(String(value), ctx), asText: button("Edit as text", () => { asText.get(doc).add(key); ctx.redraw(); }) };
        const many = MANY.has(norm(field.key));
        return {
          node: Editor.Controls.pair(names(value, set, Array.isArray(value), label),
            PLACE_KEYS.has(norm(field.key)) && Editor.Controls.chooser("place", value, ({ name }) => {
              set(many ? [...Engine.toList(value), name] : name);
              ctx.redraw();
            }, ctx)),
        };
      }
      if (field.role === "names" && Array.isArray(value)) return { node: names(value, set, true, label) };
      if (field.role === "number" && simple) return { node: input(value, (text) => set(number(text)), { placeholder: engine ? `engine uses: ${engine}` : "", "aria-label": label }) };
      if (field.role === "raw" || !simple) return { node: raw(value, set, label) };
      if (String(value ?? "").includes("\n")) return { node: area(value, set, { "aria-label": label }) };
      return { node: input(value, set, { placeholder: engine ? `engine uses: ${engine}` : "", "aria-label": label }) };
    };

    const remove = (key) => button("✕", () => { delete meta[keyOf(meta, key)]; extra.delete(key); ctx.changed(); ctx.redraw(); }, "Remove");
    const row = (field, removable) => ({ trail: JSON.stringify([keyOf(meta, field.key)]), label: field.label, hint: field.hint, control: control(field), remove: removable && remove(field.key) });

    const fixed = fields.filter((field) => field.group === "fixed");
    const optional = fields.filter((field) => field.group === "optional" && (present(field) || extra.has(field.key)));
    const absent = fields.filter((field) => field.group === "optional" && !present(field) && !extra.has(field.key));
    const known = new Set(["type", "name", ...fields.map((field) => norm(field.key))]);
    const leftover = Object.keys(meta).filter((key) => !known.has(norm(key)) && !elsewhere(key));
    const kept = leftover.filter(knownAnywhere);
    const own = leftover.filter((key) => !knownAnywhere(key));
    const freeRow = (key) => ({ trail: JSON.stringify([key]), label: key, control: { node: raw(meta[key], (value) => put(meta, key, value), key) }, remove: remove(key) });
    const nameKey = keyOf(meta, "name");

    return {
      isGame, type,
      title: isGame ? null : { value: show(meta[nameKey]), placeholder: Editor.pretty?.(fileName) ?? fileName, trail: JSON.stringify([nameKey]), set: (text) => put(meta, nameKey, text) },
      kinds: isGame ? [] : Editor.KINDS.filter((kind) => kind.type !== "list").map((kind) => ({ ...kind, on: kind.type === type, choose: () => { put(meta, "type", kind.type); ctx.redraw(); } })),
      prose: area(doc.body, (text) => { doc.body = text; ctx.changed(); }, { className: "prose", rows: Math.max(6, doc.body.length / 70 + 3), placeholder: isGame ? "What the title screen says…" : "Write here…", "aria-label": "Prose", "data-trail": '["body"]' }),
      sections: [
        { group: "fixed", title: "What it is made of", rows: fixed.map((field) => row(field, false)) },
        { group: "optional", title: "Also", rows: optional.map((field) => row(field, true)) },
        { group: "own", title: "Your own fields", rows: own.map(freeRow) },
        { group: "kept", title: "Kept from before", rows: kept.map(freeRow), note: "These belong to another kind of document. The game ignores them here; remove them when you are sure." },
      ].filter((section) => section.rows.length > 0),
      absent: absent.map((field) => button(`+ ${field.label}`, () => { extra.add(field.key); ctx.redraw(); })),
      addOwn: (name) => {
        if (!name || pick(meta, name) !== undefined) return;
        meta[name] = "value";
        ctx.changed();
        ctx.redraw();
      },
      asList: !isGame && !type && !Object.keys(meta).length ? button("📋 Edit as a list of lines", () => { doc.asList = true; ctx.redraw(); }) : null,
    };
  };
  Editor.headerSheet = sheet;

  Editor.views.register({
    id: "header",
    label: "Header",
    order: 2,
    applies: (doc, ctx) => !doc.error && ctx.type !== "list",
    render: (doc, ctx) => Editor.ui.mount("views/header", { doc, ctx }),
  });
})();
