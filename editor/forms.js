/* The form of one document. It edits doc.meta and doc.body in place.
   Editor.changed() after every edit; Editor.redraw() when controls appear or disappear. */
(() => {
  const { pick, norm } = Engine;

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

  /* The key as the file spells it ("On-Turn"), or the given name if it is not there yet. */
  const keyOf = (map, name) => Object.keys(map).find((key) => norm(key) === norm(name)) ?? name;
  /* Empty values are removed. A new or removed key never changes the order of the others. */
  const put = (map, name, value) => {
    const key = keyOf(map, name);
    if (value === undefined || value === "" || value === false) delete map[key];
    else map[key] = value;
    Editor.changed();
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
  /* What the engine does with a document. It says nothing about where the file lives. */
  Editor.KINDS = [
    { type: "", icon: "📄", label: "Page", about: "Text, a choice, or anything else" },
    { type: "list", icon: "📋", label: "List", about: "Lines to draw from at random" },
    { type: "location", icon: "📍", label: "Place", about: "Somewhere the player can be" },
    { type: "scene", icon: "🎭", label: "Scene", about: "A moment that takes over until it ends" },
    { type: "item", icon: "🎒", label: "Item", about: "Something to carry and use" },
    { type: "stat", icon: "❤️", label: "Number", about: "Health, money, courage…" },
    { type: "lore", icon: "📜", label: "Lore", about: "Something to read in the journal" },
  ];
  const WORDS = {
    say: "💬 Say", stats: "📊 Add or take away", set: "🎚️ Set to", gain: "🎁 Give", lose: "🗑️ Take", learn: "📜 Teach",
    go: "🚶 Go to", return: "↩️ Leave the scene", open: "🔓 Unlock the way to", close: "🔒 Block the way to",
    connect: "🔗 Connect places", flag: "🚩 Remember", unflag: "🏳️ Forget", let: "📝 Keep a value", unlock: "⭐ Remember forever",
    end: "🏁 End the story", if: "❓ Only if…",
  };
  const word = (verb) => WORDS[norm(verb)] ?? verb;

  /* A file that is only a list: bullets, or a few short lines, with optional # notes on top. */
  Editor.asList = (doc) => {
    if (doc.asList !== undefined) return doc.asList;
    if (doc.error || Object.keys(doc.meta).length) return false;
    const lines = doc.body.split("\n").map((line) => line.trim()).filter(Boolean);
    while (/^#+\s/.test(lines[0] ?? "")) lines.shift();
    if (!lines.length) return false;
    if (lines.every((line) => /^[-*]\s+/.test(line))) return true;
    return lines.length >= 3 && lines.every((line) => line.length <= 60 && !/[.!?]$|\{\{|\[\[|^[#>*-]/.test(line));
  };

  const listEditor = (doc) => {
    const lines = doc.body.split("\n").map((line) => line.trim()).filter(Boolean);
    const notes = [];
    while (/^#+\s/.test(lines[0] ?? "")) notes.push(lines.shift());
    const bullets = !lines.length || lines.some((line) => /^[-*]\s+/.test(line));
    const items = lines.map((line) => line.replace(/^[-*]\s+/, ""));
    const write = () => {
      doc.body = [...notes, ...items.filter((item) => item.trim()).map((item) => (bullets ? `- ${item.trim()}` : item.trim()))].join("\n");
      Editor.changed();
    };
    const box = h("div", { className: "entries" });
    const draw = (focus) => {
      box.replaceChildren(...items.map((item, i) => h("div", { className: "pair entry" },
        h("input", {
          value: item,
          oninput: (event) => { items[i] = event.target.value; write(); },
          onkeydown: (event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            items.splice(i + 1, 0, "");
            draw(i + 1);
          },
        }),
        button("✕", () => { items.splice(i, 1); write(); draw(); }, "Remove"))),
        button("+ Add a line", () => { items.push(""); draw(items.length - 1); }));
      if (focus !== undefined) box.querySelectorAll("input")[focus]?.focus();
    };
    draw();
    return box;
  };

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
    }, { className: "code", spellcheck: false });
    return h("div", {}, box, problem);
  };

  /* One or more document names: typed, or picked from the list. */
  const names = (value, set, asList) => {
    const box = input(value, (text) => {
      const parts = Engine.toList(text);
      set(!parts.length ? "" : asList && !Engine.isCommand(text.trim()) ? parts : text);
    }, { placeholder: "name, name" });
    const add = h("select", {
      className: "add",
      onchange: (event) => {
        box.value = [box.value.trim(), event.target.value].filter(Boolean).join(", ");
        box.dispatchEvent(new Event("input"));
        event.target.value = "";
      },
    }, h("option", { value: "" }, "+ add"), Editor.names().map((name) => h("option", { value: name }, name)));
    return h("div", { className: "pair" }, box, add);
  };

  /* ---------- effects ---------- */

  const VERBS = ["say", "stats", "set", "gain", "lose", "learn", "go", "return", "open", "close", "connect", "flag", "unflag", "let", "unlock", "end"];
  const START = { say: "", stats: {}, set: {}, gain: "", lose: "", learn: "", go: "", return: true, open: "", close: "", connect: [], flag: "", unflag: "", let: {}, unlock: "", end: "" };

  /* { nerve: -1 } as rows of name and amount */
  const amounts = (value, set) => {
    const rows = Object.entries(value);
    const write = () => set(Object.fromEntries(rows.filter(([name]) => name)));
    const box = h("div", { className: "amounts" });
    const draw = () => box.replaceChildren(
      ...rows.map((pair, i) => h("div", { className: "pair" },
        input(pair[0], (text) => { pair[0] = text.trim(); write(); }, { placeholder: "name", list: "stat-names" }),
        input(pair[1], (text) => { pair[1] = number(text); write(); }, { placeholder: "-1, 2, -1d4" }),
        button("✕", () => { rows.splice(i, 1); write(); draw(); }, "Remove"))),
      button("+ value", () => { rows.push(["", 1]); draw(); }),
    );
    draw();
    return box;
  };

  const control = (verb, holder, name) => {
    const value = holder[name];
    const set = (next) => { holder[name] = next; Editor.changed(); };
    const simple = value === null || typeof value !== "object";
    const isMap = !simple && !Array.isArray(value);
    if (verb === "say" && simple) return area(value, set);
    if (["stats", "set"].includes(verb) && isMap) return amounts(value, set);
    if (["gain", "lose"].includes(verb) && isMap) return amounts(value, set);
    if (["gain", "lose", "learn", "go", "open", "close", "connect"].includes(verb) && (simple || Array.isArray(value)))
      return names(value, set, Array.isArray(value) || verb === "connect");
    if (["flag", "unflag", "unlock"].includes(verb) && simple) return input(value, set);
    if (verb === "return") return h("span", { className: "note" }, "Leaves the scene.");
    if (verb === "end" && simple) return area(value, set, { placeholder: "What the last page says" });
    return raw(value, (next) => set(next ?? ""));
  };

  /* holder[name] is a list of effects, one effect, or a sentence to say. Its shape is kept. */
  const effects = (holder, name) => {
    const current = holder[name];
    const single = current !== undefined && !Array.isArray(current);
    const list = current === undefined || current === "" ? [] : single ? [current] : current;
    const commit = () => {
      if (!list.length) delete holder[name];
      else holder[name] = single && list.length === 1 ? list[0] : list;
      Editor.changed();
    };
    const redraw = () => { commit(); Editor.redraw(); };

    const items = list.map((effect, i) => {
      const remove = button("✕", () => { list.splice(i, 1); redraw(); }, "Remove");
      if (typeof effect !== "object" || effect === null)
        return h("div", { className: "effect" }, h("b", {}, word("say")), area(effect, (text) => { list[i] = text; commit(); }), remove);

      if (pick(effect, "if") !== undefined)
        return h("div", { className: "effect branch" },
          h("div", { className: "pair" }, h("b", {}, word("if")),
            input(effect[keyOf(effect, "if")], (text) => { effect[keyOf(effect, "if")] = text; Editor.changed(); }, { placeholder: "might >= 2" }), remove),
          h("div", { className: "then" }, h("small", {}, "then"), effects(effect, keyOf(effect, "then"))),
          h("div", { className: "else" }, h("small", {}, "else"), effects(effect, keyOf(effect, "else"))),
          Object.keys(effect).filter((key) => !["if", "then", "else"].includes(norm(key)))
            .map((key) => h("div", { className: "pair" }, h("b", {}, key), control(norm(key), effect, key))));

      return h("div", { className: "effect" },
        h("div", { className: "verbs" }, Object.keys(effect).map((key) =>
          h("div", { className: "verb" }, h("b", {}, word(key)), control(norm(key), effect, key)))),
        remove);
    });

    const add = h("select", {
      className: "add",
      onchange: (event) => {
        const verb = event.target.value;
        list.push(verb === "if" ? { if: "true", then: [] } : { [verb]: structuredClone(START[verb]) });
        redraw();
      },
    }, h("option", { value: "" }, "+ Then what happens?"), [...VERBS, "if"].map((verb) => h("option", { value: verb }, word(verb))));
    return h("div", { className: "effects" }, items, add);
  };

  /* ---------- actions ---------- */

  const opened = new WeakSet();

  const actions = (meta) => {
    const key = keyOf(meta, "actions");
    if (meta[key] !== undefined && !Array.isArray(meta[key])) return raw(meta[key], (value) => put(meta, key, value));
    const list = meta[key] ?? [];
    const redraw = () => { put(meta, key, list.length ? list : undefined); Editor.redraw(); };
    const move = (i, by) => { [list[i], list[i + by]] = [list[i + by], list[i]]; redraw(); };

    return h("div", {},
      list.map((action, i) => {
        if (typeof action !== "object" || action === null) return raw(action, (value) => { list[i] = value ?? ""; Editor.changed(); });
        const field = (name, label, props) => row(label, input(action[keyOf(action, name)], (text) => put(action, name, text), props));
        const check = (name, label) => h("label", { className: "check" },
          h("input", { type: "checkbox", checked: Boolean(pick(action, name)), onchange: (event) => put(action, name, event.target.checked) }), label);
        const title = h("span", {}, String(pick(action, "label") ?? "") || "Unnamed action");
        return h("details", { className: "card", open: opened.has(action), ontoggle: (event) => opened[event.target.open ? "add" : "delete"](action) },
          h("summary", {}, title),
          row("Button text", input(action[keyOf(action, "label")], (text) => { title.textContent = text || "Unnamed action"; put(action, "label", text); })),
          field("if", "Only if", { placeholder: "might >= 2 (empty: always)" }),
          field("blocked", "Shown when not allowed", { placeholder: "empty: the action is hidden" }),
          h("div", { className: "pair" }, check("once", "Only once"), check("free", "Does not use a turn"),
            h("span", { className: "grow" }),
            i > 0 && button("↑", () => move(i, -1), "Move up"),
            i < list.length - 1 && button("↓", () => move(i, 1), "Move down"),
            button("Delete action", () => { list.splice(i, 1); redraw(); })),
          h("small", {}, "What it does"),
          effects(action, keyOf(action, "do")));
      }),
      button("+ Add an action", () => { const action = { label: "New action", do: [] }; opened.add(action); list.push(action); redraw(); }));
  };

  /* ---------- the whole form ---------- */

  const TEXT = "text", LONG = "long", ONE = "one", MANY = "many", NUMBER = "number", EFFECTS = "effects", RAW = "raw";
  const choice = (...options) => ["", ...options];
  const ENTER = [["on-enter", "Each time the player enters", EFFECTS], ["on-first-enter", "The first time only", EFFECTS]];
  const FIELDS = {
    game: [
      ["title", "Title of the game", TEXT, "Saves are stored under it"],
      ["start", "Play opens at", ONE],
      ["results", "Show results as", choice("popup", "inline")],
      ["theme", "Colours", RAW], ["labels", "Interface words", RAW],
      ["on-turn", "After every decision", EFFECTS],
    ],
    location: [
      ["adjacent", "Connects both ways", MANY], ["exits", "One-way exits", MANY],
      ["access", "Can be entered if", TEXT], ["blocked", "Why it cannot", TEXT], ["hidden", "Hidden while", TEXT],
      ...ENTER, ["on-turn", "After each decision here", EFFECTS],
    ],
    scene: [
      ["choices", "Offers these to choose from", MANY], ["as", "Remember the choice as", TEXT],
      ["on-choose", "After any choice", EFFECTS], ...ENTER,
    ],
    item: [
      ["kind", "Kind", choice("tool", "consumable")], ["use-label", "Button text", TEXT], ["use-if", "Usable if", TEXT],
      ["on-use", "When used", EFFECTS], ["on-gain", "When gained", EFFECTS], ["passive", "While carried", RAW, "Like  might: 1"],
    ],
    stat: [
      ["start", "Starts at", NUMBER], ["min", "Minimum", NUMBER], ["max", "Maximum", NUMBER],
      ["display", "Shown as", choice("bar", "number", "hidden")], ["index", "Display order", NUMBER],
      ["on-empty", "When it reaches its minimum", EFFECTS],
    ],
    lore: [],
    "": [
      ["choose-if", "As a choice: allowed if", TEXT], ["blocked", "As a choice: why not", TEXT],
      ["on-choose", "As a choice: when chosen", EFFECTS], ["entrance", "A section: leads to", ONE],
    ],
  };
  const ACTIONS = new Set(["game", "location", "scene"]);

  const ALWAYS = new Set(["title", "start", "adjacent", "choices", "kind", "max"]);
  const shown = new WeakMap(); /* optional fields the author asked for, per document */

  Editor.form = (doc, isGame, fileName) => {
    const meta = doc.meta;
    if (!isGame && Editor.asList(doc)) {
      doc.asList = true;
      return h("div", { className: "page" },
        h("p", { className: "lead" }, "📋 A list. The game can draw one of these lines at random with ", h("code", {}, `/drawfrom(${fileName})`), "."),
        listEditor(doc),
        h("p", {}, button("Write it as a page instead", () => { doc.asList = false; Editor.redraw(); })));
    }
    const type = isGame ? "game" : String(pick(meta, "type") ?? "").toLowerCase();
    const fields = [
      ...(FIELDS[type] ?? []),
      ...(isGame ? [] : [
        ["step", "Joins at step", NUMBER, "Empty: only when something pulls it in"],
        ["tags", "Tags", TEXT], ["available", "Available if", TEXT],
      ]),
    ];
    if (!shown.has(doc)) shown.set(doc, new Set());
    const extra = shown.get(doc);

    const field = ([name, label, kind, hint]) => {
      const key = keyOf(meta, name);
      const value = meta[key];
      const set = (next) => put(meta, key, next);
      const simple = value === undefined || value === null || typeof value !== "object";
      let body;
      if (kind === EFFECTS) return h("section", {}, h("h3", {}, label), effects(meta, key));
      if (Array.isArray(kind)) body = select(show(value), kind, set);
      else if (kind === RAW || (!simple && !(Array.isArray(value) && [MANY, TEXT, ONE].includes(kind)))) body = raw(value, set);
      else if (kind === MANY || kind === ONE) body = names(value, set, Array.isArray(value));
      else if (kind === NUMBER) body = input(value, (text) => set(number(text)));
      else if (String(value ?? "").includes("\n")) body = area(value, set);
      else body = input(value, (text) => set(Array.isArray(value) ? Engine.toList(text) : text));
      return h("div", { className: "row" }, h("span", {}, label), body, hint && h("small", {}, hint));
    };

    const visible = ([name]) => ALWAYS.has(name) || extra.has(name) || pick(meta, name) !== undefined;
    const hidden = fields.filter((item) => !visible(item));

    const known = new Set(fields.map(([name]) => norm(name)));
    known.add("type").add("name");
    if (ACTIONS.has(type)) known.add("actions");
    const others = Object.keys(meta).filter((key) => !known.has(norm(key)));
    const newName = h("input", { placeholder: "name of your own field", spellcheck: false });
    const nameKey = keyOf(meta, "name");

    return h("div", { className: "page" },
      !isGame && h("input", { className: "title", value: show(meta[nameKey]), placeholder: Editor.pretty(fileName), title: "Name shown to players", oninput: (event) => put(meta, nameKey, event.target.value) }),
      !isGame && h("div", { className: "kinds" }, Editor.KINDS.filter((kind) => kind.type !== "list").map((kind) =>
        h("button", { type: "button", className: kind.type === type ? "on" : "", title: kind.about, onclick: () => { put(meta, "type", kind.type); Editor.redraw(); } }, `${kind.icon} ${kind.label}`))),
      area(doc.body, (text) => { doc.body = text; Editor.changed(); }, { className: "prose", rows: Math.max(6, doc.body.length / 70 + 3), placeholder: isGame ? "What the title screen says…" : "Write here…" }),
      h("small", {}, "{{name}} inserts a value · *italic* · **bold** · [[document]] makes a link"),
      fields.filter((item) => item[2] !== EFFECTS && visible(item)).map(field),
      ACTIONS.has(type) && h("section", {}, h("h3", {}, "What the player can do"), actions(meta)),
      fields.filter((item) => item[2] === EFFECTS && visible(item)).map(field),
      others.length > 0 && h("section", {}, h("h3", {}, "Your own fields"),
        others.map((key) => h("div", { className: "row" }, h("span", {}, key), raw(meta[key], (value) => put(meta, key, value))))),
      h("section", { className: "more" }, h("h3", {}, "Add more"),
        h("div", { className: "pills" }, hidden.map(([name, label]) => button(`+ ${label}`, () => { extra.add(name); Editor.redraw(); }))),
        h("div", { className: "pair" }, newName, button("+ Add", () => {
          const name = newName.value.trim();
          if (!name || pick(meta, name) !== undefined) return;
          meta[name] = "value";
          Editor.changed();
          Editor.redraw();
        }))),
      !isGame && !type && !Object.keys(meta).length && h("p", {}, button("📋 Edit as a list of lines", () => { doc.asList = true; Editor.redraw(); })));
  };
})();
