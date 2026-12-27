/* The small controls every view builds with. Each edits a value in place and calls Editor.changed(). */
(() => {
  const { norm } = Engine;

  const h = (Editor.h = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
      else if (name in node && name !== "list") node[name] = value;
      else node.setAttribute(name, value);
    }
    node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
    return node;
  });

  /* replaceChildren would write "null" for an empty part: put only the parts there are, as h() does. */
  Editor.fill = (node, ...children) => { node.replaceChildren(...children.flat().filter((child) => child !== null && child !== undefined && child !== false)); return node; };

  /* The key as the file spells it ("On-Turn"), or the given name if it is not there yet. */
  const keyOf = (map, name) => Object.keys(map).find((key) => norm(key) === norm(name)) ?? name;
  /* Empty values are removed. A new or removed key never changes the order of the others. */
  const put = (map, name, value) => {
    const key = keyOf(map, name);
    if (value === undefined || value === "" || value === false) delete map[key];
    else map[key] = value;
    Editor.changed?.();
  };

  const number = (text) => (/^[+-]?(0|[1-9]\d*)(\.\d+)?$/.test(text.trim()) ? Number(text) : text.trim());
  const show = (value) => (Array.isArray(value) ? value.join(", ") : String(value ?? ""));
  const row = (label, control, hint) =>
    h("label", { className: "row" }, h("span", {}, label), control, hint && h("small", {}, hint));
  const button = (text, onclick, title = text) => h("button", { type: "button", onclick, title }, text);

  const input = (value, set, props = {}) =>
    h("input", { value: show(value), spellcheck: false, ...props, oninput: (event) => set(event.target.value) });
  const area = (value, set, props = {}) =>
    h("textarea", { value: String(value ?? ""), rows: Math.min(12, String(value ?? "").split("\n").length + 1), ...props, oninput: (event) => set(event.target.value) });

  const select = (value, options, set) => {
    const all = value && !options.includes(value) ? [...options, value] : options;
    return h("select", { onchange: (event) => set(event.target.value) },
      all.map((option) => h("option", { value: option, selected: option === value }, option || "—")));
  };

  /* Metadata as text, for anything without a control of its own. */
  const raw = (value, set) => {
    const problem = h("small", { className: "bad" });
    const box = area(Editor.writeValue(value), (text) => {
      try { set(Editor.readValue(text)); problem.textContent = ""; }
      catch (error) { problem.textContent = `Not applied yet. ${error.message.replace(/^Line \d+: /, "")}`; }
    }, { className: "code", spellcheck: false, "aria-label": "Value, written as in the file" });
    return h("div", {}, box, problem);
  };

  /* One or more document names: typed, or picked from the list. */
  const names = (value, set, asList) => {
    const box = input(value, (text) => {
      const parts = Engine.toList(text);
      set(!parts.length ? "" : asList && !Engine.isCommand(text.trim()) ? parts : text);
    }, { placeholder: "name, name", "aria-label": "Names of documents" });
    const add = h("select", {
      className: "add",
      "aria-label": "Add a document",
      onchange: (event) => {
        box.value = [box.value.trim(), event.target.value].filter(Boolean).join(", ");
        box.dispatchEvent(new Event("input"));
        event.target.value = "";
      },
    }, h("option", { value: "" }, "+ add"), (Editor.names?.() ?? []).map((name) => h("option", { value: name }, name)));
    return h("div", { className: "pair" }, box, add);
  };

  const KIND_ICONS = { flag: "🚩", stat: "📊", item: "🎒", lore: "📜", place: "📍", unlock: "⭐" };
  const trailText = (trail) => JSON.stringify(trail);

  /* The flags, stats, items... a condition at this trail mentions, as buttons that open their seeker. */
  const chips = (trail, ctx) => {
    const wanted = trailText(trail);
    const seen = new Set();
    const found = ctx.refs.usesIn(ctx.path).filter((ref) => trailText(ref.at.trail) === wanted && !ref.dynamic && ref.use === "checks")
      .filter((ref) => !seen.has(ref.kind + ref.name) && seen.add(ref.kind + ref.name));
    return h("div", { className: "chips" }, found.map((ref) => {
      const entity = ctx.refs.entity(ref.kind, ref.name);
      return h("button", { type: "button", className: "chip", title: `See every use of ${entity?.display ?? ref.name}`, onclick: () => ctx.seek(ref.kind, { current: ref.name, pick: false }) },
        `${KIND_ICONS[ref.kind] ?? ""} ${entity?.display ?? ref.name}`);
    }));
  };

  /* A condition: one line in plain words, built in its pop-up (spec 003), and what it mentions. */
  const condition = (value, set, trail, ctx, title = "Only if") => {
    const chipsNow = chips(trail, ctx);
    const holder = h("div", { className: "condition", "data-trail": trailText(trail) },
      Editor.fields.condition(value, (next) => { set(next); chipsNow.replaceWith(chips(trail, ctx)); }, ctx, { title }), chipsNow);
    return holder;
  };

  /* A seeker button next to a field: what it returns replaces the field (or joins a list). */
  const chooser = (kind, current, apply, ctx) => button("Choose…", async () => {
    const result = await ctx.seek(kind, { current: Array.isArray(current) ? "" : String(current ?? "") });
    if (result) apply(result);
  }, `Choose from every ${kind} in the game`);

  Editor.Controls = { h, keyOf, put, number, show, row, button, input, area, select, raw, names, condition, chooser, chips };
})();
