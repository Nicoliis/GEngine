/* The quick flow for a scene: what it is called, what happens, what it offers (a choice of documents, from a
   whole folder or picked one by one, or actions), and (optional) how the choice is remembered and what follows. */
(() => {
  const { pick, toList } = Engine;
  const { common, controls } = Editor.flows;
  const h = (...args) => Editor.Controls.h(...args);
  const keyOf = (path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();

  const offersOf = (doc, ctx) => ctx.run.offers ?? (pick(doc.meta, "choices") !== undefined ? "choices" : Array.isArray(pick(doc.meta, "actions")) ? "actions" : "choices");
  const folderOf = (value) => (typeof value === "string" && Engine.isCommand(value) ? Engine.parseCommand(value) : null);
  const folders = (ctx) => [...new Set([...ctx.documents().keys()].filter((path) => path.includes("/")).map((path) => path.split("/").slice(0, -1).join("/")))].sort();
  const pickable = (ctx) => [...ctx.documents()].filter(([path, doc]) => path !== "game.md" && !Editor.asList(doc) && path !== ctx.run.path)
    .map(([path, doc]) => ({ value: keyOf(path), label: Editor.summary.title(doc, path, Editor.flows.typeOf(doc, path)) }));
  const label = (name) => { const e = Editor.refs.entity("place", name) ?? Editor.refs.entity("item", name); return e?.display ?? String(name).split("/").pop(); };

  Editor.flows.register("scene", {
    title: () => "scene",
    steps: [
      common.type,
      common.name,
      common.prose("What happens?", "Before dawn, the elder hands you a flint."),
      {
        id: "offers", ask: "What does it offer?", owns: [],
        read: (doc, ctx) => offersOf(doc, ctx),
        write: (doc, answer, ctx) => { ctx.run.offers = answer; },
        control: (answer, set) => controls.choose([
          { value: "choices", label: "A choice", about: "Documents to choose from, such as who you are" },
          { value: "actions", label: "Actions", about: "Such as fight or flee" },
        ], answer, set),
      },
      {
        id: "choices", ask: "What can be chosen?", owns: ["choices"],
        when: (doc, ctx) => offersOf(doc, ctx) === "choices",
        read: (doc) => {
          const value = pick(doc.meta, "choices");
          const command = folderOf(value);
          if (command?.name === "all") return { mode: "folder", folder: command.args[0] };
          if (value === undefined) return { mode: "folder", folder: null };
          return { mode: "pick", names: toList(value) };
        },
        check: (answer) => (answer.mode === "folder" ? (answer.folder ? null : "Choose a folder, or pick them one by one.") : answer.names.length ? null : "Pick at least one."),
        write: (doc, answer) => {
          const key = Editor.Controls.keyOf(doc.meta, "choices");
          const next = answer.mode === "folder" ? `/all(${answer.folder})` : answer.names.length === 1 ? answer.names[0] : answer.names;
          if (JSON.stringify(doc.meta[key]) === JSON.stringify(next)) return;
          doc.meta[key] = next;
        },
        part: (doc) => {
          const value = pick(doc.meta, "choices");
          if (value === undefined) return null;
          const command = folderOf(value);
          if (command?.name === "all") return { text: `Offers a choice of everything in ${command.args[0]}` };
          return { text: `Offers a choice of ${toList(value).map(label).join(", ")}` };
        },
        control: (answer, set, ctx) => {
          const host = h("div", { className: "choices-step" });
          const draw = () => {
            if (answer.mode === "folder") host.replaceChildren(
              controls.choose(folders(ctx).map((folder) => ({ value: folder, label: `Everything in ${folder}` })), answer.folder, (folder) => { answer.folder = folder; set(answer); }),
              h("button", { type: "button", className: "link", onclick: () => { answer = { mode: "pick", names: [] }; set(answer); draw(); } }, "Pick them one by one instead"));
            else host.replaceChildren(
              controls.pickMany(pickable(ctx), answer.names, (names) => { answer.names = names; set(answer); }, { label: "Find a document" }),
              h("button", { type: "button", className: "link", onclick: () => { answer = { mode: "folder", folder: null }; set(answer); draw(); } }, "Choose a whole folder instead"));
          };
          draw();
          return host;
        },
      },
      { ...common.actions(), optional: false, when: (doc, ctx) => offersOf(doc, ctx) === "actions" },
      {
        id: "as", ask: "What should the choice be remembered as?", optional: true, owns: ["as"],
        when: (doc, ctx) => offersOf(doc, ctx) === "choices",
        read: (doc) => String(pick(doc.meta, "as") ?? ""),
        write: (doc, answer) => { const key = Editor.Controls.keyOf(doc.meta, "as"); const v = answer.trim(); if ((doc.meta[key] ?? "") === v) return; if (v) doc.meta[key] = v; else delete doc.meta[key]; },
        part: (doc) => (pick(doc.meta, "as") ? { text: `remembered as ${pick(doc.meta, "as")}` } : null),
        control: (answer, set) => controls.text(answer, set, { "aria-label": "Remembered as", placeholder: "origin" }),
      },
      common.lines("on-choose", "on-choose", "What happens after any choice?", { optional: true, label: "After a choice" }),
    ],
  });
})();
