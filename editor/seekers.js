/* Seekers: one dialog to find a flag, stat, item, lore entry, place or unlock, and see every use of it
   before choosing it. Editor.seek(kind, options) resolves with { name, ... } or null.
     options.current   the name in the field now, highlighted first
     options.pick      false: only look around (no "Use this"), as from the toolbar
   Highlighting never changes the caller's field. Following a use closes the seeker and opens that use.
   A kind can add to the dialog through Editor.seekers.extras[kind] = { row, detail, footer, result, typed }. */
(() => {
  const { norm } = Engine;
  const h = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
      else if (name in node) node[name] = value;
      else node.setAttribute(name, value);
    }
    node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
    return node;
  };

  const TITLES = { flag: "Flags", stat: "Stats", item: "Items", lore: "Lore", place: "Places and scenes", unlock: "Permanent unlocks", bag: "Bags", value: "Remembered values" };
  const USES = {
    defines: "Defined in", keeps: "Kept", sets: "Set", clears: "Cleared", checks: "Checked", adds: "Added to or taken from",
    passive: "Changed while carried", gives: "Given", takes: "Taken", teaches: "Taught", links: "Linked from prose",
    leads: "Leads here", opens: "Opened", closes: "Closed", unlocks: "Unlocked", draws: "Drawn from",
  };
  const ORDER = Object.keys(USES);
  const extras = {};

  /* The shortest name that means only this document; a flag or unlock as most often written. */
  const nameToWrite = (entity) => {
    if (!entity.doc) return entity.display;
    const last = entity.doc.split("/").pop();
    const twins = Editor.refs.entities(entity.kind).filter((other) => other.doc && other.doc.split("/").pop() === last);
    return twins.length > 1 ? entity.doc : last;
  };
  const where = (entity) => (entity.doc && entity.doc.includes("/") ? entity.doc.split("/").slice(0, -1).join("/") : "");
  const total = (entity) => Object.entries(entity.uses).filter(([how]) => how !== "defines").reduce((sum, [, list]) => sum + list.length, 0);

  let dialog = null;
  const ui = {};
  const make = () => {
    ui.title = h("strong", { id: "seeker-title" });
    ui.filter = h("input", { type: "search", placeholder: "Find…", spellcheck: false, autocomplete: "off", "aria-label": "Find", "aria-controls": "seeker-options" });
    ui.options = h("div", { id: "seeker-options", role: "listbox", "aria-label": "Results", tabIndex: -1 });
    ui.detail = h("div", { className: "seeker-detail", "aria-live": "polite" });
    ui.footer = h("div", { className: "seeker-footer pair" });
    ui.use = h("button", { type: "button", className: "main" }, "Use this");
    ui.close = h("button", { type: "button" }, "Close");
    dialog = h("dialog", { className: "seeker", "aria-labelledby": "seeker-title" },
      h("div", { className: "bar" }, ui.title, h("span", { className: "grow" }), ui.close),
      h("div", { className: "seeker-body" }, h("div", { className: "seeker-list" }, ui.filter, ui.options), ui.detail),
      h("div", { className: "bar" }, ui.footer, h("span", { className: "grow" }), ui.use));
    document.body.append(dialog);
  };

  Editor.seekers = { extras, nameToWrite, USES };

  const count = (entity, how) => entity.uses[how]?.length ?? 0;
  const facts = (pairs) => h("dl", {}, pairs.filter(([, value]) => value !== undefined && value !== "").flatMap(([term, value]) => [h("dt", {}, term), h("dd", {}, String(value))]));

  /* Flags: how often each is set, cleared and checked; a name that is not there yet can be typed. */
  extras.flag = {
    row: (entity) => `set ${count(entity, "sets")} · cleared ${count(entity, "clears")} · checked ${count(entity, "checks")}`,
    typed: (text) => `+ Use a new flag: "${text}"`,
  };
  extras.unlock = {
    row: (entity) => `unlocked ${count(entity, "unlocks")} · checked ${count(entity, "checks")}`,
    typed: (text) => `+ Use a new unlock: "${text}"`,
  };

  /* A stat, item, place or lore entry named here that does not exist yet is created (spec 003 FR-001d): queued
     behind the running flow, or kept as an unfinished element (a draft) when no flow is running. */
  const FLOW_OF = { stat: "stat", item: "item", place: "location", lore: "lore" };
  const WORDS_OF = { stat: "stat", item: "item", place: "place", lore: "lore entry" };
  const slug = (text) => text.toLowerCase().replace(/[<>:"|?*\\/]+/g, "").replace(/\s+/g, "-");
  const create = (kind, typed) => {
    const entry = { type: FLOW_OF[kind], name: typed, slug: slug(typed), context: null };
    if (Editor.flow?.active) Editor.flow.queue(entry);
    else {
      Editor.drafts.save({ id: Editor.drafts.newId(), type: entry.type, step: "name", meta: {}, body: "", name: typed, queue: [] });
      Editor.app?.say(`${typed} is kept as an unfinished ${WORDS_OF[kind]}: finish it from the list.`);
    }
    return { name: entry.slug, created: true };
  };

  /* Remembered values: where each is kept and checked. */
  extras.value = {
    row: (entity) => `kept ${count(entity, "keeps")} · checked ${count(entity, "checks")}`,
    typed: (text) => `+ Use a new remembered value: "${text}"`,
  };

  /* Items, lore and places: what they are, and how the game reaches them. */
  extras.item = {
    row: (entity) => `given ${count(entity, "gives")} · taken ${count(entity, "takes")} · checked ${count(entity, "checks")}`,
    detail: (entity) => [facts([
      ["Kind", entity.facts.kind], ["Button text", entity.facts.useLabel],
      ["While carried", entity.facts.passive ? Object.entries(entity.facts.passive).map(([name, n]) => `${name} ${n > 0 ? "+" : ""}${n}`).join(", ") : ""],
    ])],
  };
  extras.lore = {
    row: (entity) => `taught ${count(entity, "teaches")} · linked ${count(entity, "links")} · checked ${count(entity, "checks")}`,
  };
  extras.place = {
    row: (entity) => [entity.facts.type, `${count(entity, "leads")} ways in`].filter(Boolean).join(" · "),
    detail: (entity) => entity.dynamic ? [] : [facts([
      ["What it is", entity.facts.type], ["Reachable from the start", entity.facts.reachable ? "yes" : "no"],
      ["Way onward", entity.facts.deadEnd ? "none" : "yes"],
    ])],
  };

  /* Stats: what the number is, its limits, and how this step changes it. */
  const readable = (text) => {
    if (String(text).trim() === "") return false;
    try { Engine.parseExpression(String(text)); return true; } catch { return false; }
  };
  extras.stat = {
    row: (entity) => `${entity.facts.inRun === false ? "not in the run · " : ""}changed ${count(entity, "adds") + count(entity, "sets")} · checked ${count(entity, "checks")}`,
    detail: (entity) => [facts([
      ["Starts at", entity.facts.start], ["Minimum", entity.facts.min], ["Maximum", entity.facts.max],
      ["Shown as", entity.facts.display], ["In the run", entity.facts.inRun ? "yes" : "no, it has no step"],
    ])],
    footer: (entity, state) => {
      state.mode ??= state.options.mode === "set" ? "set" : "add";
      state.amount ??= String(state.options.amount ?? (state.mode === "set" ? entity.facts.start ?? 0 : 1));
      const radio = (value, label) => h("label", { className: "check" },
        h("input", { type: "radio", name: "seeker-mode", value, checked: state.mode === value, onchange: () => { state.mode = value; state.refresh(); } }), label);
      const amount = h("input", { type: "text", value: state.amount, "aria-label": "Amount", placeholder: "1, -2, 1d4", spellcheck: false,
        className: readable(state.amount) ? "" : "invalid",
        oninput: (event) => { state.amount = event.target.value; event.target.classList.toggle("invalid", !readable(state.amount)); state.refresh(true); } });
      return h("div", { className: "pair stat-choice" }, radio("add", "Add or take away"), radio("set", "Set to"), amount);
    },
    blocked: (entity, state) => !readable(state.amount ?? "1"),
    result: (entity, state) => {
      const text = String(state.amount).trim();
      return { mode: state.mode, amount: /^[+-]?(0|[1-9]\d*)(\.\d+)?$/.test(text) ? Number(text) : text };
    },
  };

  for (const kind of Object.keys(FLOW_OF)) Object.assign(extras[kind] ??= {}, { typed: (text) => `+ Create the ${WORDS_OF[kind]} "${text}"`, create: (text) => create(kind, text) });

  Editor.seek = (kind, options = {}) => new Promise((resolve) => {
    if (!dialog) make();
    const pick = options.pick !== false;
    const extra = extras[kind] ?? {};
    const state = { kind, options, highlighted: null, rows: [], settle: null };
    /* Called by a kind's footer: redraw it, or only recheck the Use button while typing. */
    state.refresh = (keepFooter) => {
      const entity = state.rows[state.highlighted];
      if (!keepFooter) ui.footer.replaceChildren(...(pick && entity ? [extra.footer?.(entity, state)].filter(Boolean) : []));
      ui.use.disabled = !entity || entity.dynamic || Boolean(extra.blocked?.(entity, state));
    };
    const opener = document.activeElement;
    let done = false;
    const finish = (result, then) => {
      if (done) return;
      done = true;
      if (result?.name) Editor.lines?.used(kind, result.name);
      dialog.close();
      opener?.focus?.();
      resolve(result);
      then?.();
    };
    state.settle = finish;

    const all = Editor.refs.entities(kind);
    const fixed = all.filter((entity) => !entity.dynamic);
    const during = all.filter((entity) => entity.dynamic);

    const row = (entity, i) => h("div", {
      id: `seeker-option-${i}`, role: "option", className: `option${entity.warnings.length ? " warned" : ""}${entity.dynamic ? " dynamic" : ""}`,
      "aria-selected": "false", onmousemove: () => highlight(i), onclick: () => { highlight(i); if (pick) confirm(); },
    },
    h("span", { className: "label" }, entity.display),
    entity.warnings.length > 0 && h("span", { className: "warn", title: entity.warnings.join(". ") }, "⚠", h("span", { className: "sr" }, ` ${entity.warnings.join(". ")}`)),
    h("small", {}, extra.row?.(entity) ?? ([where(entity), `${total(entity)} uses`].filter(Boolean).join(" · "))));

    const draw = () => {
      const wanted = norm(ui.filter.value);
      const match = (entity) => !wanted || norm(`${entity.display} ${entity.name}`).includes(wanted);
      /* The most recently used first (spec 003 FR-001d), then as listed. */
      const order = (Editor.lines?.namesOf(kind) ?? []).map((o) => norm(o.value));
      const rank = (entity) => { const at = order.indexOf(norm(entity.doc ? nameToWrite(entity) : kind === "flag" || kind === "unlock" ? entity.display : entity.name)); return at < 0 ? Infinity : at; };
      const shown = fixed.filter(match).map((entity, i) => [entity, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([entity]) => entity);
      const later = during.filter(match);
      state.rows = [...shown, ...later];
      const items = state.rows.map(row);
      const nodes = [...items.slice(0, shown.length)];
      if (later.length) nodes.push(h("div", { className: "heading", role: "presentation" }, "Decided during play"), ...items.slice(shown.length));
      const typed = ui.filter.value.trim();
      if (pick && extra.typed && typed && !all.some((entity) => norm(entity.display) === norm(typed)))
        nodes.push(h("button", { type: "button", className: "new", onclick: () => finish(extra.create ? extra.create(typed) : { name: typed, created: true }) }, extra.typed(typed)));
      if (!state.rows.length && !nodes.length) nodes.push(h("p", { className: "note" }, "Nothing here yet."));
      ui.options.replaceChildren(...nodes);
      const start = state.rows.findIndex((entity) => options.current && (norm(entity.name) === norm(options.current) || norm(nameToWrite(entity)) === norm(options.current) || norm(entity.display) === norm(options.current)));
      highlight(state.rows.length ? Math.max(0, state.highlighted === null ? start : Math.min(state.highlighted, state.rows.length - 1)) : null);
    };

    const highlight = (i) => {
      state.highlighted = i;
      ui.options.querySelectorAll("[role=option]").forEach((node) => node.setAttribute("aria-selected", String(node.id === `seeker-option-${i}`)));
      const node = i === null ? null : ui.options.querySelector(`#seeker-option-${i}`);
      if (node) { ui.filter.setAttribute("aria-activedescendant", node.id); node.scrollIntoView({ block: "nearest" }); }
      else ui.filter.removeAttribute("aria-activedescendant");
      const entity = i === null ? null : state.rows[i];
      ui.detail.replaceChildren(...(entity ? detail(entity) : [h("p", { className: "note" }, "Nothing to show.")]).filter(Boolean));
      ui.footer.replaceChildren(...(pick && entity ? [extra.footer?.(entity, state)].filter(Boolean) : []));
      ui.use.disabled = !entity || entity.dynamic || Boolean(extra.blocked?.(entity, state));
    };

    const detail = (entity) => [
      h("h3", {}, entity.display),
      entity.doc && h("p", { className: "note" }, entity.doc),
      entity.description && h("p", { className: "description" }, entity.description),
      ...(extra.detail?.(entity, state) ?? []),
      entity.warnings.length > 0 && h("ul", { className: "warnings" }, entity.warnings.map((text) => h("li", {}, "⚠ ", text))),
      ...ORDER.filter((how) => entity.uses[how]?.length).map((how) => h("section", {},
        h("h4", {}, `${USES[how]} (${entity.uses[how].length})`),
        h("ul", { className: "uses" }, entity.uses[how].map((ref) => h("li", {},
          h("button", { type: "button", className: "link", title: "Open this use", onclick: () => finish(null, () => Editor.reveal?.(ref.at)) },
            ref.at.path.replace(/\.(md|txt)$/i, ""), ref.at.label && ` — ${ref.at.label}`, ref.dynamic && ` (${ref.expression})`)))))),
      total(entity) === 0 && h("p", { className: "note" }, "Nothing uses it yet."),
    ];

    const confirm = () => {
      const entity = state.rows[state.highlighted];
      if (!pick || !entity || entity.dynamic || extra.blocked?.(entity, state)) return;
      finish({ name: nameToWrite(entity), ...(extra.result?.(entity, state) ?? {}) });
    };

    ui.title.textContent = TITLES[kind] ?? kind;
    ui.filter.value = "";
    ui.use.hidden = !pick;
    ui.use.onclick = confirm;
    ui.close.onclick = () => finish(null);
    ui.filter.oninput = () => { state.highlighted = 0; draw(); };
    ui.filter.onkeydown = (event) => {
      const last = state.rows.length - 1;
      if (event.key === "ArrowDown") { event.preventDefault(); highlight(Math.min(last, (state.highlighted ?? -1) + 1)); }
      else if (event.key === "ArrowUp") { event.preventDefault(); highlight(Math.max(0, (state.highlighted ?? 1) - 1)); }
      else if (event.key === "Enter") { event.preventDefault(); confirm(); }
    };
    dialog.oncancel = (event) => { event.preventDefault(); finish(null); };
    draw();
    dialog.showModal();
    ui.filter.focus();
  });
})();
