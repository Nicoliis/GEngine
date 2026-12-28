/* Seekers: one dialog to find a flag, stat, item, lore entry, place or unlock, and see every use of it
   before choosing it. Editor.seek(kind, options) resolves with { name, ... } or null.
     options.current   the name in the field now, highlighted first
     options.pick      false: only look around (no "Use this"), as from the toolbar
   Highlighting never changes the caller's field. Following a use closes the seeker and opens that use.
   A kind can add to the dialog through Editor.seekers.extras[kind] = { row, detail, footer, result, typed }:
   detail(entity) gives groups of [term, value] facts, and footer "stat" asks how a step changes a stat.
   The dialog is drawn by editor/elements/seekers/seeker.html. */
(() => {
  const { norm } = Engine;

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

  Editor.seekers = { extras, nameToWrite, USES };

  const count = (entity, how) => entity.uses[how]?.length ?? 0;
  const facts = (pairs) => pairs.filter(([, value]) => value !== undefined && value !== "").map(([term, value]) => [term, String(value)]);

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
    footer: "stat",
    /* Before the footer shows for a stat: add or set, and by how much. */
    prepare: (entity, state) => {
      state.mode ??= state.options.mode === "set" ? "set" : "add";
      state.amount ??= String(state.options.amount ?? (state.mode === "set" ? entity.facts.start ?? 0 : 1));
    },
    readable,
    blocked: (entity, state) => !readable(state.amount ?? "1"),
    result: (entity, state) => {
      const text = String(state.amount).trim();
      return { mode: state.mode, amount: /^[+-]?(0|[1-9]\d*)(\.\d+)?$/.test(text) ? Number(text) : text };
    },
  };

  for (const kind of Object.keys(FLOW_OF)) Object.assign(extras[kind] ??= {}, { typed: (text) => `+ Create the ${WORDS_OF[kind]} "${text}"`, create: (text) => create(kind, text) });

  Editor.seek = (kind, options = {}) => new Promise((resolve) => {
    if (!dialog) { dialog = Editor.ui.mount("seekers/seeker", { session: null }); document.body.append(dialog); }
    const view = Editor.ui.instance(dialog);
    const pick = options.pick !== false;
    const extra = extras[kind] ?? {};
    const state = { kind, options };
    const all = Editor.refs.entities(kind);
    const fixed = all.filter((entity) => !entity.dynamic);
    const during = all.filter((entity) => entity.dynamic);
    const opener = document.activeElement;
    let done = false;

    const session = {
      kind, options, pick, extra, state, title: TITLES[kind] ?? kind,
      filter: "", highlighted: null, rows: [], shownCount: 0, typedLabel: "", blocked: true, amountOk: true,
      rowText: (entity) => extra.row?.(entity) ?? [where(entity), `${total(entity)} uses`].filter(Boolean).join(" · "),
      facts: (entity) => extra.detail?.(entity, state) ?? [],
      uses: (entity) => ORDER.filter((how) => entity.uses[how]?.length).map((how) => ({ how, title: `${USES[how]} (${entity.uses[how].length})`, refs: entity.uses[how] })),
      total,
    };

    /* What the footer and the Use button say for the highlighted entity. */
    const settle = () => {
      const entity = session.rows[session.highlighted];
      if (pick && entity) extra.prepare?.(entity, state);
      session.amountOk = extra.readable ? extra.readable(state.amount ?? "1") : true;
      session.blocked = !entity || entity.dynamic || Boolean(extra.blocked?.(entity, state));
    };
    session.refresh = () => { settle(); view.update({ session }); };

    session.finish = (result, then) => {
      if (done) return;
      done = true;
      if (result?.name) Editor.lines?.used(kind, result.name);
      dialog.close();
      opener?.focus?.();
      resolve(result);
      then?.();
    };
    state.settle = session.finish;

    session.highlight = (i) => {
      session.highlighted = i;
      session.refresh();
      if (i !== null) dialog.querySelector(`#seeker-option-${i}`)?.scrollIntoView({ block: "nearest" });
    };

    session.draw = () => {
      const wanted = norm(session.filter);
      const match = (entity) => !wanted || norm(`${entity.display} ${entity.name}`).includes(wanted);
      /* The most recently used first (spec 003 FR-001d), then as listed. */
      const order = (Editor.lines?.namesOf(kind) ?? []).map((o) => norm(o.value));
      const rank = (entity) => { const at = order.indexOf(norm(entity.doc ? nameToWrite(entity) : kind === "flag" || kind === "unlock" ? entity.display : entity.name)); return at < 0 ? Infinity : at; };
      const shown = fixed.filter(match).map((entity, i) => [entity, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([entity]) => entity);
      const later = during.filter(match);
      session.rows = [...shown, ...later];
      session.shownCount = shown.length;
      const typed = session.filter.trim();
      session.typedLabel = pick && extra.typed && typed && !all.some((entity) => norm(entity.display) === norm(typed)) ? extra.typed(typed) : "";
      const start = session.rows.findIndex((entity) => options.current && (norm(entity.name) === norm(options.current) || norm(nameToWrite(entity)) === norm(options.current) || norm(entity.display) === norm(options.current)));
      session.highlight(session.rows.length ? Math.max(0, session.highlighted === null ? start : Math.min(session.highlighted, session.rows.length - 1)) : null);
    };

    session.confirm = () => {
      const entity = session.rows[session.highlighted];
      if (!pick || !entity || entity.dynamic || extra.blocked?.(entity, state)) return;
      session.finish({ name: nameToWrite(entity), ...(extra.result?.(entity, state) ?? {}) });
    };
    session.createTyped = () => {
      const typed = session.filter.trim();
      session.finish(extra.create ? extra.create(typed) : { name: typed, created: true });
    };
    session.follow = (how, r) => {
      const ref = session.rows[session.highlighted]?.uses[how]?.[r];
      if (ref) session.finish(null, () => Editor.reveal?.(ref.at));
    };

    session.draw();
    dialog.showModal();
    dialog.querySelector("input[type=search]").focus();
  });
})();
