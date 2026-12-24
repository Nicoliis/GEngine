/* Opening, the list of documents, saving, problems and play test. */
(() => {
  const { problems, pick } = Engine;
  const { h } = Editor.Controls;
  const $ = (id) => document.getElementById(id);

  /* docs: path -> document being edited. saved: path -> its text on disk. */
  const state = {
    docs: new Map(), saved: new Map(), folder: null, current: null, library: null,
    view: null, lastViewByType: new Map(), lastTabs: new Map(), focus: null,
  };

  const isDocument = (path) => /\.(md|txt)$/i.test(path) && !path.split("/").some((part) => part.startsWith("."));
  const isGame = (path) => path.toLowerCase() === "game.md";
  const textOf = (path) => Editor.writeDocument(state.docs.get(path));
  /* A file that was only read is left alone, whatever its line endings or last blank line. */
  const isDirty = (path) => {
    if (!state.saved.has(path)) return true;
    const loaded = Editor.writeDocument(Editor.readDocument(state.saved.get(path)));
    return textOf(path) !== loaded;
  };
  const deleted = () => [...state.saved.keys()].filter((path) => !state.docs.has(path));
  const unsaved = () => [...state.docs.keys()].some(isDirty) || deleted().length > 0;
  const files = () => [...state.docs.keys()].map((path) => ({ path, text: textOf(path) }));
  const say = (text) => { $("message").textContent = text; };

  /* ---------- opening ---------- */

  const load = (found, folder) => {
    /* Paths are kept relative to the folder that holds game.md */
    const start = found.map((file) => file.path).filter((path) => /(^|\/)game\.md$/i.test(path))
      .sort((a, b) => a.split("/").length - b.split("/").length)[0];
    if (!start) throw new Engine.AuthorError("There is no game.md in here. Every game starts from a file with that name.");
    const root = start.slice(0, -"game.md".length);
    const mine = found.filter((file) => file.path.startsWith(root)).map((file) => ({ path: file.path.slice(root.length), text: file.text }));
    state.folder = folder && { handle: folder, root };
    state.saved = new Map(mine.map((file) => [file.path, file.text]));
    state.docs = new Map(mine.map((file) => [file.path, Editor.readDocument(file.text)]));
    open(start.slice(root.length));
    $("welcome").hidden = true;
    $("work").hidden = false;
    $("save").textContent = state.folder ? "Save to folder" : "Download ZIP";
    check();
  };

  const attempt = async (action) => {
    try { say(""); await action(); }
    catch (error) {
      if (error.name === "AbortError") return;
      console.error(error);
      say(error.message);
    }
  };
  const discard = () => !unsaved() || confirm("Changes that are not saved will be lost. Continue?");

  const walk = async (handle, prefix = "", out = []) => {
    for await (const [name, item] of handle.entries()) {
      if (name.startsWith(".")) continue;
      if (item.kind === "directory") await walk(item, `${prefix}${name}/`, out);
      else if (isDocument(prefix + name)) out.push({ path: prefix + name, text: await (await item.getFile()).text() });
    }
    return out;
  };

  const openFolder = () => attempt(async () => {
    if (!discard()) return;
    if (!window.showDirectoryPicker) return $("pick-folder").click();
    const handle = await showDirectoryPicker({ mode: "readwrite" });
    load(await walk(handle), handle);
  });

  const newGame = () => attempt(() => {
    if (!discard()) return;
    load([
      { path: "game.md", text: "---\ntitle: My game\nstart: locations/home\n---\nA new story begins.\n" },
      { path: "locations/home.md", text: "---\nname: Home\ntype: location\nactions:\n  - label: Look around\n    do:\n      - say: Nothing much here yet.\n---\nYou are at home.\n" },
    ], null);
    state.saved.clear();
    refresh();
  });

  /* ---------- the list and the form ---------- */

  /* The shortest name that means only this document */
  Editor.names = () => {
    const keys = [...state.docs.keys()].filter((path) => !isGame(path))
      .map((path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase());
    const last = (key) => key.split("/").pop();
    return keys.map((key) => (keys.filter((other) => last(other) === last(key)).length > 1 ? key : last(key))).sort();
  };

  const stem = (path) => path.split("/").pop().replace(/\.(md|txt)$/i, "");
  const folderOf = (path) => path.split("/").slice(0, -1).join("/");
  Editor.pretty = (text) => { const words = String(text).replace(/[-_]+/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };

  const closed = new Set();
  try { for (const folder of JSON.parse(localStorage.getItem("editor-closed")) ?? []) closed.add(folder); } catch { /* all open */ }
  const toggle = (folder) => {
    if (!closed.delete(folder)) closed.add(folder);
    try { localStorage.setItem("editor-closed", JSON.stringify([...closed])); } catch { /* not remembered */ }
    list();
  };
  const hue = (text) => Engine.hash(text) % 360;

  const iconOf = (path) => {
    const doc = state.docs.get(path);
    if (doc.error) return "⚠️";
    if (isGame(path)) return "⭐";
    if (Editor.asList(doc)) return "📋";
    const type = String(pick(doc.meta, "type") ?? "").toLowerCase();
    return (Editor.KINDS.find((kind) => kind.type === type) ?? Editor.KINDS[0]).icon;
  };
  const titleOf = (path) => {
    const doc = state.docs.get(path);
    if (isGame(path)) return "The game itself";
    const name = pick(doc.meta, "name");
    if (typeof name === "string" && name && !name.includes("{{") && !Engine.isCommand(name)) return name;
    return Editor.pretty(stem(path));
  };
  const entry = (path, label = titleOf(path)) => h("button", {
    type: "button",
    title: path,
    className: ["doc", path === state.current && "current", isDirty(path) && "dirty", state.docs.get(path).error && "broken"].filter(Boolean).join(" "),
    onclick: () => open(path),
  }, h("span", { className: "icon" }, iconOf(path)), h("span", { className: "label" }, label));

  /* Your folders are the categories, as deep as you like. A folder with an index.md is also a document. */
  const list = () => {
    const filter = $("filter").value.trim().toLowerCase();
    const root = { folders: new Map(), files: [] };
    for (const path of [...state.docs.keys()].sort((a, b) => isGame(b) - isGame(a) || a.localeCompare(b))) {
      if (filter && !`${path} ${titleOf(path)}`.toLowerCase().includes(filter)) continue;
      let at = root;
      for (const part of folderOf(path).split("/").filter(Boolean)) {
        if (!at.folders.has(part)) at.folders.set(part, { folders: new Map(), files: [] });
        at = at.folders.get(part);
      }
      at.files.push(path);
    }
    const count = (node) => node.files.length + [...node.folders.values()].reduce((total, child) => total + count(child), 0);
    const branch = (node, prefix) => [
      node.files.filter((path) => !prefix || !/^index\.(md|txt)$/i.test(path.split("/").pop())).map((path) => entry(path)),
      [...node.folders].sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) => {
        const folder = prefix + name;
        const index = child.files.find((path) => /^index\.(md|txt)$/i.test(path.split("/").pop()));
        const isClosed = !filter && closed.has(folder);
        return h("div", { className: "folder", style: `--hue: ${hue(folder)}` },
          h("div", { className: "head" },
            h("button", { type: "button", className: "name", "aria-expanded": String(!isClosed), onclick: () => toggle(folder) },
              `${isClosed ? "▸" : "▾"} ${Editor.pretty(name)}`, h("span", { className: "count" }, count(child))),
            h("button", { type: "button", className: "plus", title: `New document in ${folder}`, onclick: () => create(folder) }, "+")),
          !isClosed && h("div", { className: "inside" }, index && entry(index, "About this folder"), branch(child, `${folder}/`)));
      }),
    ].flat();
    $("list").replaceChildren(...branch(root, ""));
    $("stat-names").replaceChildren(...[...state.docs].filter(([, doc]) => String(pick(doc.meta, "type")) === "stat")
      .map(([path]) => h("option", { value: stem(path) })));
  };

  /* What a view receives: see specs/001-editor-multi-view/contracts/views.md */
  const typeOf = (path, doc) => (isGame(path) ? "game" : Editor.asList(doc) ? "list" : String(pick(doc.meta, "type") ?? "").toLowerCase());
  const context = () => {
    const path = state.current;
    const doc = state.docs.get(path);
    return {
      path, type: typeOf(path, doc), isGame: isGame(path), refs: Editor.refs, focus: state.focus,
      fileName: stem(path.replace(/\/index\.(md|txt)$/i, "")),
      changed, redraw: draw, open: (target, view, focus) => { state.focus = focus ?? null; open(target, view); },
      replace: (next) => { state.docs.set(path, next); tabs(); changed(); },
      seek: (kind, options) => Editor.seek(kind, options),
    };
  };

  /* The tabs of the views that apply. A header that cannot be read keeps only Text usable. */
  const tabs = () => {
    const doc = state.docs.get(state.current);
    const ctx = context();
    const usable = Editor.views.applicable(doc, ctx);
    if (!doc.error) state.lastTabs.set(state.current, usable.map((view) => view.id));
    const ids = doc.error ? state.lastTabs.get(state.current) ?? ["text", "header"] : usable.map((view) => view.id);
    const bar = $("tabs");
    bar.onkeydown = (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const enabled = [...bar.querySelectorAll(".tab:not(:disabled)")];
      const at = enabled.indexOf(document.activeElement);
      const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: enabled.length - 1 }[event.key];
      const target = enabled[(next + enabled.length) % enabled.length];
      if (target) { event.preventDefault(); choose(target.id.slice(4)); }
    };
    bar.replaceChildren(...ids.map((id) => {
      const view = Editor.views.get(id);
      const enabled = usable.includes(view);
      return h("button", {
        type: "button", role: "tab", id: `tab-${id}`, className: "tab",
        "aria-selected": String(id === state.view), "aria-controls": "form", tabIndex: id === state.view ? 0 : -1,
        disabled: !enabled, title: enabled ? "" : `Fix the header first: ${doc.error}`,
        onclick: () => choose(id),
      }, view.label);
    }));
  };
  const choose = (id) => {
    state.view = id;
    state.lastViewByType.set(typeOf(state.current, state.docs.get(state.current)), id);
    draw();
    $(`tab-${id}`)?.focus();
  };

  /* Scroll to the spot a seeker or a problem pointed at, and mark it for a moment. */
  const reveal = (host) => {
    const at = state.focus;
    state.focus = null;
    if (!at || at.path !== state.current) return;
    const trail = at.trail ?? [];
    for (let size = trail.length; size >= 0; size--) {
      const found = host.querySelector(`[data-trail='${JSON.stringify(trail.slice(0, size)).replace(/'/g, "\\'")}']`);
      if (!found) continue;
      for (let up = found; up && up !== host; up = up.parentElement) if (up.tagName === "DETAILS") up.open = true;
      found.scrollIntoView({ block: "center" });
      found.classList.add("flash");
      setTimeout(() => found.classList.remove("flash"), 1600);
      found.querySelector("input, textarea, select, summary")?.focus({ preventScroll: true });
      return;
    }
  };

  const draw = () => {
    const doc = state.docs.get(state.current);
    const host = $("form");
    const at = host.scrollTop;
    $("path").textContent = state.current.split("/").map((part) => part.replace(/\.(md|txt)$/i, "")).join("  ›  ");
    for (const id of ["rename", "remove"]) $(id).hidden = isGame(state.current);
    const ctx = context();
    const usable = Editor.views.applicable(doc, ctx);
    const remembered = state.lastViewByType.get(ctx.type);
    const wanted = [state.view, state.focus?.view, remembered].find((id) => usable.some((view) => view.id === id));
    /* Unless the author chose otherwise, a document opens on its first focused view, not its raw text. */
    state.view = doc.error ? "text" : wanted ?? (usable.find((view) => view.id !== "text") ?? usable[0]).id;
    tabs();
    host.replaceChildren(Editor.views.get(state.view).render(doc, ctx));
    host.scrollTop = at;
    reveal(host);
  };

  const open = (path, view = null) => {
    state.current = path;
    state.view = view;
    $("form").scrollTop = 0;
    draw();
    list();
  };
  const refresh = () => { draw(); list(); };

  /* Open the document where something is used, and show that spot. at: { path, trail, view } */
  Editor.reveal = (at) => {
    if (!at || !state.docs.has(at.path)) return;
    state.focus = at;
    open(at.path, at.view ?? null);
  };

  /* Rewriting a header drops its # comments: ask once per document before the first rewrite is kept. */
  const keepComments = () => {
    const doc = state.docs.get(state.current);
    if (!doc || doc.commentWarned || !/^\s*#\s/m.test(doc.head ?? "")) return;
    if (JSON.stringify(doc.meta) === JSON.stringify(doc.original)) return;
    if (confirm("Changing this header removes its # comments. Continue?")) doc.commentWarned = true;
    else { doc.meta = structuredClone(doc.original); draw(); }
  };

  let timer;
  const changed = () => {
    keepComments();
    clearTimeout(timer);
    timer = setTimeout(() => { list(); check(); }, 300);
  };
  Editor.changed = changed;
  Editor.redraw = draw;

  /* ---------- new, rename, delete ---------- */

  const askPath = (question, suggestion) => {
    const answer = prompt(question, suggestion)?.trim().replace(/\\/g, "/").replace(/^\/+/, "");
    if (!answer) return null;
    const path = /\.(md|txt)$/i.test(answer) ? answer : `${answer}.md`;
    const taken = [...state.docs.keys()].some((other) => other.toLowerCase() === path.toLowerCase());
    if (!taken && isDocument(path) && !/[<>:"|?*]|(^|\/)\.\.?(\/|$)/.test(path)) return path;
    alert(taken ? `There is already a file called ${path}.` : `"${path}" cannot be used as a file name.`);
    return null;
  };

  /* Any name, in any folder. What it does in the game is a separate choice. */
  const create = (folder) => {
    $("new-name").value = "";
    $("new-folder").value = folder;
    $("new-own").checked = false;
    $("new-error").textContent = "";
    $("new-kinds").querySelector("input").checked = true;
    $("folders").replaceChildren(...[...new Set([...state.docs.keys()].map(folderOf).filter(Boolean))].sort().map((value) => h("option", { value })));
    $("new").showModal();
    $("new-name").focus();
  };

  const add = (event) => {
    event.preventDefault();
    const name = $("new-name").value.trim();
    const slug = name.toLowerCase().replace(/[<>:"|?*\\/]+/g, "").replace(/\s+/g, "-").replace(/^\.+/, "");
    const folder = $("new-folder").value.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    const path = [folder, $("new-own").checked ? `${slug}/index.md` : `${slug}.md`].filter(Boolean).join("/");
    const taken = [...state.docs.keys()].some((other) => other.toLowerCase() === path.toLowerCase());
    if (!slug || taken || !isDocument(path) || /[<>:"|?*]|(^|\/)\.\.?(\/|$)/.test(path)) {
      $("new-error").textContent = taken ? `There is already a file called ${path}.` : "Give it a name that can be used for a file.";
      return;
    }
    const kind = $("new-kinds").querySelector("input:checked").value;
    const meta = {};
    if (kind !== "list") {
      if (name !== Editor.pretty(slug)) meta.name = name;
      if (kind) meta.type = kind;
      if (kind === "stat") Object.assign(meta, { step: 1, start: 5, max: 10 });
    }
    const header = Object.keys(meta).length ? `---\n${Editor.writeMeta(meta)}\n---\n` : "";
    const doc = Editor.readDocument(header);
    if (kind === "list") doc.asList = true;
    state.docs.set(path, doc);
    for (let up = folderOf(path); up; up = folderOf(up)) closed.delete(up);
    $("new").close();
    open(path);
    check();
  };

  const rename = () => {
    const path = askPath("New folder and name. Other documents that mention the old name are not changed; the problems list will show them.", state.current);
    if (!path) return;
    state.docs.set(path, state.docs.get(state.current));
    state.docs.delete(state.current);
    open(path);
    check();
  };

  const remove = () => {
    if (!confirm(`Delete ${state.current}? The file is removed from the folder when you save.`)) return;
    state.docs.delete(state.current);
    open([...state.docs.keys()].find(isGame));
    check();
  };

  /* ---------- saving ---------- */

  const fileAt = async (path, create) => {
    const parts = (state.folder.root + path).split("/");
    const name = parts.pop();
    let folder = state.folder.handle;
    for (const part of parts) folder = await folder.getDirectoryHandle(part, { create });
    return { folder, name };
  };
  const onDisk = async (path) => {
    try {
      const { folder, name } = await fileAt(path, false);
      return await (await (await folder.getFileHandle(name)).getFile()).text();
    } catch (error) {
      if (error.name === "NotFoundError") return null;
      throw error;
    }
  };

  const save = () => attempt(async () => {
    if (!state.folder) return download();
    const writes = [...state.docs.keys()].filter(isDirty);
    const removals = deleted();
    if (!writes.length && !removals.length) return say("Nothing to save.");

    /* Never write over an edit made by hand while the editor was open. */
    const clashes = [];
    for (const path of [...writes, ...removals]) {
      const disk = await onDisk(path);
      if (disk !== null && disk !== state.saved.get(path)) clashes.push(path);
    }
    if (clashes.length && !confirm(`Changed on disk since you opened them:\n\n${clashes.join("\n")}\n\nReplace them with the editor's version?`)) return;

    /* Removals first: a rename that only changes capitals is the same file on Windows. */
    for (const path of removals) {
      if (await onDisk(path) !== null) {
        const { folder, name } = await fileAt(path, false);
        await folder.removeEntry(name);
      }
      state.saved.delete(path);
    }
    for (const path of writes) {
      const { folder, name } = await fileAt(path, true);
      const stream = await (await folder.getFileHandle(name, { create: true })).createWritable();
      const text = textOf(path);
      await stream.write(text);
      await stream.close();
      state.saved.set(path, text);
    }
    list();
    say(`Saved ${writes.length} and removed ${removals.length}.`);
  });

  const download = () => {
    const link = h("a", { href: URL.createObjectURL(Editor.zip(files())), download: "game.zip" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    state.saved = new Map(files().map((file) => [file.path, file.text]));
    list();
    say("Downloaded game.zip.");
  };

  /* ---------- problems ---------- */

  const check = () => {
    problems.clear();
    let library = null;
    try {
      library = new Engine.Library(files());
      Engine.check(library);
      /* Building a run also finds what only shows up when drawing. */
      Engine.Run.create(library, { runs: 0, unlocks: {} }, "editor");
    } catch (error) {
      if (!(error instanceof Engine.AuthorError)) console.error(error);
      problems.add(error.message);
    }
    state.library = library;
    if (library) Editor.refs.build(library);
    const found = problems.list;
    $("count").textContent = found.length ? `Problems (${found.length})` : "No problems found";
    /* Each problem opens its document at the spot it is about, in the view that edits it. */
    $("problems").replaceChildren(...found.map(({ message, where, at }) => h("li", {},
      state.docs.has(where) ? h("button", { type: "button", onclick: () => Editor.reveal({ path: where, trail: at?.trail ?? [], view: at ? Editor.refs.viewOf(at.trail) : null }) }, where) : where, " ", message)));
  };

  /* ---------- play test ---------- */

  /* The real player in a frame, with its own memory so tests never touch your saved runs. */
  const play = (fromHere) => attempt(async () => {
    check();
    if (!state.library) return;
    const dialog = $("test");
    const frame = h("iframe", { title: "Play test", src: "../index.html" });
    const loaded = new Promise((done) => frame.addEventListener("load", done, { once: true }));
    $("test-frame").replaceChildren(frame);
    dialog.showModal();
    await loaded;
    const game = frame.contentWindow;
    for (let i = 0; i < 100 && !game.document.querySelector('[data-element="loader"] h1'); i++) await new Promise((r) => setTimeout(r, 50));

    const memory = new Map();
    Object.assign(game.Engine.store, {
      get: async (key) => memory.get(key),
      set: async (key, value) => void memory.set(key, JSON.parse(JSON.stringify(value))),
      remove: async (key) => void memory.delete(key),
      keys: async () => [...memory.keys()],
    });
    await game.Engine.do.openFolder(files().map(({ path, text }) => ({ name: path, text: async () => text })));
    await game.Engine.do.newRun();
    if (!fromHere) return;
    const key = state.current.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();
    const run = game.Engine.session.run;
    run.go(key);
    run.drain();
    game.UI.render();
  });

  /* ---------- wiring ---------- */

  $("open").onclick = $("open-first").onclick = openFolder;
  $("new-game").onclick = $("new-first").onclick = newGame;
  $("open-zip").onclick = () => { if (discard()) $("pick-zip").click(); };
  $("pick-zip").onchange = (event) => attempt(async () => {
    const [file] = event.target.files;
    if (file) load(await Engine.readZip(await file.arrayBuffer()), null);
    event.target.value = "";
  });
  $("pick-folder").onchange = (event) => attempt(async () => {
    load(await Engine.readFolder(event.target.files), null);
    event.target.value = "";
  });
  $("save").onclick = save;
  $("create").onclick = () => create(folderOf(state.current));
  $("new-form").onsubmit = add;
  $("new-cancel").onclick = () => $("new").close();
  $("rename").onclick = rename;
  $("remove").onclick = remove;
  $("filter").oninput = list;
  /* Look through every flag, stat, item... of the game, without choosing one. */
  $("seek").onchange = async (event) => {
    const kind = event.target.value;
    if (!kind) return;
    await Editor.seek(kind, { pick: false });
    event.target.value = "";
  };
  $("play").onclick = () => play(false);
  $("play-here").onclick = () => play(true);
  $("close-test").onclick = () => $("test").close();
  $("test").onclose = () => $("test-frame").replaceChildren();
  $("new-kinds").append(...Editor.KINDS.map((kind) => h("label", {},
    h("input", { type: "radio", name: "kind", value: kind.type }),
    h("span", { className: "icon" }, kind.icon), h("b", {}, kind.label), h("small", {}, kind.about))));
  addEventListener("beforeunload", (event) => { if (state.docs.size && unsaved()) event.preventDefault(); });
  addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (state.docs.size) save();
    }
  });

  Editor.load = load;
  Editor.state = state;
})();
