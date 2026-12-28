/* The small controls every view uses, drawn by the elements in editor/elements/controls/. Each edits a value in place
   and calls Editor.changed(). Editor.h is kept only for the files not moved yet (specs/005-editor-html-elements). */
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

  /* Each control is an element in editor/elements/controls/; these keep the calls the views make. */
  const mount = (name, props) => Editor.ui.mount(`controls/${name}`, props);
  const row = (label, control, hint) => mount("row", { label, control, hint });
  const button = (text, onclick, title = text) => mount("button", { text, onclick, title });
  const input = (value, set, attrs = {}) => mount("input", { value: show(value), set, attrs });
  const area = (value, set, attrs = {}) => mount("area", { value: String(value ?? ""), set, attrs });
  const select = (value, options, set) => mount("select", { value, options, set });

  /* Metadata as text, for anything without a control of its own. */
  const raw = (value, set, label) => mount("raw-value", { text: Editor.writeValue(value), set, label });

  /* One or more document names: typed, or picked from the list. */
  const names = (value, set, asList, label) => mount("names", {
    value: show(value), label,
    typed: (text) => {
      const parts = Engine.toList(text);
      set(!parts.length ? "" : asList && !Engine.isCommand(text.trim()) ? parts : text);
    },
  });

  /* The flags, stats, items... a condition at this trail mentions, as buttons that open their seeker. */
  const chips = (trail, ctx) => mount("chips", { trail, ctx });

  /* A condition: one line in plain words, built in its pop-up (spec 003), and what it mentions. */
  const condition = (value, set, trail, ctx, title = "Only if") => mount("condition", { value, set, trail, ctx, title });

  /* Controls side by side, and a remark in place of a control. */
  const pair = (...nodes) => mount("pair", { nodes });
  const note = (text) => mount("note", { text });

  /* A seeker button next to a field: what it returns replaces the field (or joins a list). */
  const chooser = (kind, current, apply, ctx) => button("Choose…", async () => {
    const result = await ctx.seek(kind, { current: Array.isArray(current) ? "" : String(current ?? "") });
    if (result) apply(result);
  }, `Choose from every ${kind} in the game`);

  Editor.Controls = { h, keyOf, put, number, show, row, button, input, area, select, raw, names, condition, chooser, chips, pair, note };
})();
