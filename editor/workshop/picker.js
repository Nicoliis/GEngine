/* The picker: a sheet that offers the game's own names for a blank (spec FR-035, research R6). Each name shows how
   many places use it, and can list them before it is chosen (constitution Principle II: show where a thing is used
   before the choice is confirmed). New… asks only a name; for a document, Workshop mode makes it at once, named.
     Editor.workshop.pick({ kind, title }) -> Promise<{ name, create? } | null>
   kind: place | item | stat | lore | flag. create: { path, doc } for a new document, made by the caller together
   with the pin's change, as one undoable change. */
(() => {
  const { pick: field } = Engine;
  const h = (...args) => Editor.h(...args);
  const recent = new Map(); /* kind -> names, most recent first, for this session */

  const WORDS = { place: "place", item: "item", stat: "stat", lore: "lore entry", flag: "flag" };
  const TYPE = { place: "location", item: "item", stat: "stat", lore: "lore", scene: "scene", page: "" };
  const FOLDER = { place: "places", scene: "scenes", item: "items", stat: "stats", lore: "lore", page: "pages" };
  const USE_WORDS = {
    gives: "Given", takes: "Taken", checks: "Checked", adds: "Changed", sets: "Set", leads: "Leads here", teaches: "Taught",
    links: "Linked", clears: "Forgotten", passive: "Changed while carried", opens: "Opened", closes: "Closed", draws: "Drawn", keeps: "Kept",
  };

  const remember = (kind, name) => {
    const list = (recent.get(kind) ?? []).filter((other) => other !== name);
    recent.set(kind, [name, ...list].slice(0, 20));
  };

  /* Every use of an entity but its own definition, in plain words: "Given in Market (Buy bread)". */
  const usesOf = (entity) => Object.entries(entity.uses ?? {}).filter(([how]) => how !== "defines")
    .flatMap(([how, list]) => list.map((ref) => {
      const path = ref.at?.path;
      const doc = path ? Editor.app?.documents().get(path) : null;
      const where = path ? Editor.app?.titleOfDoc(path, doc) ?? path : "somewhere";
      const verb = entity.kind === "flag" && how === "sets" ? "Remembered" : USE_WORDS[how] ?? how;
      return `${verb} in ${where}${ref.at?.label ? ` (${ref.at.label})` : ""}`;
    }));

  /* The folder for a new document of a kind: the one most used by documents of that kind, else the default. */
  const folderFor = (kind) => {
    const docs = Editor.app?.documents() ?? new Map();
    const counts = new Map();
    for (const [path, doc] of docs) {
      if (doc.error || Editor.app.isGame(path)) continue;
      const type = String(field(doc.meta, "type") ?? "").toLowerCase();
      if (type !== TYPE[kind]) continue;
      const folder = Editor.app.folderOf(path);
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
    const best = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    return best ? best[0] : FOLDER[kind];
  };

  /* A new document of a kind, named: { path, doc, name }. */
  const newDocument = (kind, title) => {
    const docs = Editor.app.documents();
    const folder = folderFor(kind);
    const slug = Editor.slugOf(title) || kind;
    let path = `${folder ? `${folder}/` : ""}${slug}.md`;
    for (let n = 2; [...docs.keys()].some((other) => other.toLowerCase() === path.toLowerCase()); n++) path = `${folder ? `${folder}/` : ""}${slug}-${n}.md`;
    const meta = {};
    if (TYPE[kind]) meta.type = TYPE[kind];
    if (title.trim() && title.trim().toLowerCase() !== slug.replace(/-/g, " ")) meta.name = title.trim();
    if (kind === "stat") meta.step = 1;
    const head = Object.keys(meta).length ? `---\n${Editor.writeMeta(meta)}\n---\n` : "";
    const doc = Editor.readDocument(`${head}\n`);
    const key = Editor.workshop.board.keyOf(path);
    return { path, doc, key };
  };

  let dialog = null;
  const sheet = () => {
    if (!dialog) dialog = h("dialog", { className: "ws-picker", "aria-labelledby": "ws-picker-title" });
    /* In the lower part of Workshop mode, under the quest, which stays in view; Escape closes it (workshop.js). */
    const host = Editor.workshop.host?.() ?? document.body;
    if (dialog.parentNode !== host) host.append(dialog);
    return dialog;
  };

  const pick = ({ kind, title }) => new Promise((resolve) => {
    const box = sheet();
    const entities = (Editor.refs.entities(kind === "place" ? "place" : kind) ?? []).filter((entity) => !entity.dynamic && (kind === "flag" || entity.doc));
    const order = recent.get(kind) ?? [];
    entities.sort((a, b) => {
      const ra = order.indexOf(a.name), rb = order.indexOf(b.name);
      return (ra < 0 ? 999 : ra) - (rb < 0 ? 999 : rb) || a.display.localeCompare(b.display);
    });
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      if (value) remember(kind, value.key ?? value.name);
      box.close();
      resolve(value);
    };
    const nameOf = (entity) => (kind === "flag" ? entity.display : Editor.workshop.pins.helpers.nameFor(entity.name, Editor.app?.library?.()));

    const filter = h("input", { type: "search", placeholder: `Find a ${WORDS[kind]}`, "aria-label": `Find a ${WORDS[kind]}` });
    const list = h("ul", { className: "ws-choices" });
    const draw = () => {
      const wanted = filter.value.trim().toLowerCase();
      list.replaceChildren(...entities.filter((entity) => !wanted || entity.display.toLowerCase().includes(wanted)).map((entity) => {
        const uses = usesOf(entity);
        const where = h("ul", { className: "ws-uses", hidden: true }, uses.length ? uses.map((text) => h("li", {}, text)) : h("li", {}, "Not used anywhere yet."));
        const more = h("button", { type: "button", className: "ws-uses-toggle", "aria-expanded": "false", "aria-label": `Where ${entity.display} is used` },
          uses.length === 1 ? "Used in 1 place" : `Used in ${uses.length} places`);
        more.onclick = () => { where.hidden = !where.hidden; more.setAttribute("aria-expanded", String(!where.hidden)); };
        return h("li", {},
          h("div", { className: "ws-choice-row" },
            h("button", { type: "button", className: "ws-choice", onclick: () => finish({ name: nameOf(entity), key: entity.name }) }, entity.display),
            more),
          where);
      }));
    };
    filter.oninput = draw;

    const typed = h("input", { type: "text", placeholder: `Name of the new ${WORDS[kind]}`, "aria-label": `Name of the new ${WORDS[kind]}` });
    const create = () => {
      const text = typed.value.trim();
      if (!text) { typed.focus(); return; }
      if (kind === "flag") return finish({ name: Editor.slugOf(text) });
      const made = newDocument(kind, text);
      finish({ name: Editor.workshop.pins.helpers.nameFor(made.key, Editor.app?.library?.()), key: made.key, create: made });
    };
    typed.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); create(); } };
    const fresh = h("div", { className: "ws-new", hidden: true }, typed, h("button", { type: "button", className: "main", onclick: create }, "Make it"));
    const newButton = h("button", { type: "button", className: "ws-new-toggle", onclick: () => { fresh.hidden = false; newButton.hidden = true; typed.focus(); } }, `New ${WORDS[kind]}…`);

    Editor.fill(box,
      h("div", { className: "ws-sheet-head" },
        h("h2", { id: "ws-picker-title" }, title ?? `Choose a ${WORDS[kind]}`),
        h("button", { type: "button", onclick: () => finish(null) }, "Cancel")),
      entities.length > 6 ? filter : null,
      entities.length ? list : h("p", { className: "ws-empty" }, `There is no ${WORDS[kind]} yet.`),
      newButton, fresh);
    draw();
    if (box.open) box.close();
    /* A close event from an earlier pick arrives while this one is open again: it is not a Cancel. */
    box.onclose = () => { if (!box.open) finish(null); };
    box.show();
    (entities.length ? (entities.length > 6 ? filter : list.querySelector("button")) : newButton)?.focus();
  });

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.pick = pick;
  Editor.workshop.newDocument = newDocument;
  Editor.workshop.usesOf = usesOf;
})();
