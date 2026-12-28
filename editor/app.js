/* Opening, the list of documents, saving, problems and play test. */
(() => {
  const { problems, pick } = Engine;
  const { h } = Editor.Controls;
  const $ = (id) => document.getElementById(id);

  /* docs: path -> document being edited. saved: path -> its text on disk. */
  const state = {
    docs: new Map(), saved: new Map(), folder: null, current: null, library: null,
    view: null, lastTabs: new Map(), focus: null,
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
    Editor.history.clear();
    Editor.workshop?.opened?.();
    open(start.slice(root.length));
    $("welcome").hidden = true;
    $("save").textContent = state.folder ? "Save" : "Save ZIP";
    $("save").title = state.folder ? "Save into the folder (Ctrl+S)" : "Download the game as a ZIP (Ctrl+S)";
    check();
    showMode(Editor.workshop?.profile.get().mode ?? "workshop");
  };

  /* ---------- the two modes: Workshop (editor/workshop/) and the advanced editor ---------- */

  /* Both show the same documents, history and drafts: switching only shows one root and hides the other. */
  const showMode = (mode) => {
    const workshop = mode === "workshop" && Boolean(Editor.workshop?.show);
    Editor.history.flush();
    $("work").hidden = workshop;
    $("workshop").hidden = !workshop;
    Editor.workshop?.profile.update((profile) => { profile.mode = workshop ? "workshop" : "advanced"; });
    if (workshop) Editor.workshop.show();
    else { Editor.workshop?.hide?.(); if (state.current && state.docs.has(state.current)) refresh(); }
  };
  const inWorkshop = () => !$("workshop").hidden;

  const attempt = async (action) => {
    try { say(""); await Editor.ready; await action(); }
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

  const newGame = ({ workshop = false } = {}) => attempt(() => {
    if (!discard()) return;
    /* Workshop mode starts from the game card alone: its quests build the rest, from the first one. That is so from
       the welcome screen too, when Workshop mode is the one used last. */
    if (workshop || inWorkshop() || Editor.workshop?.profile?.get().mode === "workshop") {
      load([{ path: "game.md", text: "---\ntitle: Untitled game\n---\n" }], null);
      state.saved.clear();
      return;
    }
    load([
      { path: "game.md", text: "---\ntitle: My game\nstart: locations/home\n---\nA new story begins.\n" },
      { path: "locations/home.md", text: "---\nname: Home\ntype: location\nactions:\n  - label: Look around\n    do:\n      - say: Nothing much here yet.\n---\nYou are at home.\n" },
    ], null);
    state.saved.clear();
    refresh();
    /* A new game starts with its own quick flow: title, where play starts, what happens every turn. */
    Editor.flow.fill("game.md", "game");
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
  /* A document's name in messages, also for one that is not (or no longer) in the game. */
  const titleOfDoc = (path, doc) => {
    if (isGame(path)) return "the game itself";
    const name = doc && pick(doc.meta, "name");
    return typeof name === "string" && name && !name.includes("{{") ? name : Editor.pretty(stem(path));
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
            h("button", { type: "button", className: "plus", title: `New element in ${folder}`, "aria-label": `New element in ${folder}`, onclick: () => Editor.flow.start(null, { folder }) }, "+")),
          !isClosed && h("div", { className: "inside" }, index && entry(index, "About this folder"), branch(child, `${folder}/`)));
      }),
    ].flat();
    /* Unfinished elements: kept in this browser until finished or discarded; never part of the game yet. */
    const drafts = Editor.drafts.list();
    const draftGroup = drafts.length > 0 && !filter && h("div", { className: "drafts" }, h("h3", {}, "Unfinished"),
      drafts.map((draft) => h("div", { className: "pair" },
        h("button", { type: "button", className: "draft", onclick: () => { closePanels(); Editor.flow.resume(draft.id); } },
          `✎ ${draft.name || "Something new"} `, h("small", {}, `(${Editor.flows.WORDS[draft.type] ?? draft.type})`)),
        h("button", { type: "button", className: "draft-discard", "aria-label": `Discard ${draft.name || "this unfinished element"}`, onclick: () => {
          if (!confirm(`Discard the unfinished ${Editor.flows.WORDS[draft.type] ?? "element"} ${draft.name || ""}? This cannot be undone.`)) return;
          Editor.drafts.remove(draft.id);
          list();
        } }, "✕"))));
    $("list").replaceChildren(...[draftGroup, ...branch(root, "")].filter(Boolean));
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
    const wanted = [state.view, state.focus?.view].find((id) => usable.some((view) => view.id === id));
    /* A document opens on its card (a list on its list), whatever tab was used before (spec FR-012). */
    state.view = doc.error ? "text" : wanted ?? (usable.find((view) => view.id === "card") ?? usable.find((view) => view.id !== "text") ?? usable[0]).id;
    tabs();
    host.replaceChildren(Editor.views.get(state.view).render(doc, ctx));
    host.scrollTop = at;
    reveal(host);
  };

  /* Pop-ups with unsaved changes ask before another document opens; either way they close (spec 003 FR-024). */
  const leavePopups = () => {
    if (!Editor.popup?.depth) return true;
    if (Editor.popup.dirty && !confirm("Leave the open pop-ups? Their changes are not kept.")) return false;
    Editor.popup.cancelAll();
    return true;
  };

  const open = (path, view = null) => {
    if (!leavePopups()) return;
    if (Editor.flow.active) Editor.flow.leave();
    closePanels();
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
    if (inWorkshop()) showMode("advanced");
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
    Editor.history.touched(state.current);
    undoButtons();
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

  /* A new document joins the game: one change in the history. */
  const createDocument = (path, doc, label = `Created ${titleOfDoc(path, doc)}`, extras = []) => {
    const others = extras.filter((extra) => state.docs.has(extra.path));
    const before = new Map([[path, null], ...others.map((extra) => [extra.path, structuredClone(state.docs.get(extra.path))])]);
    for (const extra of others) extra.apply(state.docs.get(extra.path));
    Editor.history.record(label, before, new Map([[path, doc], ...others.map((extra) => [extra.path, state.docs.get(extra.path)])]));
    state.docs.set(path, doc);
    for (let up = folderOf(path); up; up = folderOf(up)) closed.delete(up);
    check();
  };
  const renameDocument = (from, to) => {
    const doc = state.docs.get(from);
    Editor.history.record(`Renamed ${titleOf(from)} → ${stem(to)}`, new Map([[from, doc], [to, null]]), new Map([[from, null], [to, doc]]));
    state.docs.set(to, doc);
    state.docs.delete(from);
    check();
  };
  const removeDocument = (path) => {
    Editor.history.record(`Deleted ${titleOf(path)}`, new Map([[path, state.docs.get(path)]]), new Map([[path, null]]));
    state.docs.delete(path);
    check();
  };

  const rename = () => {
    const path = askPath("New folder and name. Other documents that mention the old name are not changed; the problems list will show them.", state.current);
    if (!path) return;
    renameDocument(state.current, path);
    open(path);
  };

  const remove = () => {
    if (!confirm(`Delete ${state.current}? The file is removed from the folder when you save.`)) return;
    removeDocument(state.current);
    open([...state.docs.keys()].find(isGame));
  };

  /* ---------- undo and redo ---------- */

  const undoButtons = () => {
    if (!$("undo")) return;
    $("undo").disabled = !Editor.history.canUndo;
    $("redo").disabled = $("redo-more").disabled = !Editor.history.canRedo;
  };
  Editor.history.attach({
    docs: () => state.docs,
    /* "Bread, When used: +4 Food": the document, then the first part of its summary that changed. */
    label: (before, after, paths) => paths.map((path) => {
      const was = before.get(path), now = after.get(path);
      const name = titleOfDoc(path, now ?? was);
      if (!was || !now || was.error || now.error) return name;
      const partsOf = (doc) => { try { return Editor.summary(doc, path).parts.map((part) => part.text); } catch { return []; } };
      const old = partsOf(was), fresh = partsOf(now);
      const changed = fresh.find((text) => !old.includes(text)) ?? old.find((text) => !fresh.includes(text)) ?? (was.body !== now.body ? "text" : null);
      return changed ? `${name}, ${changed}` : name;
    }).join("; "),
    apply: (change, how, side) => {
      for (const [path, doc] of side) {
        if (doc) state.docs.set(path, structuredClone(doc));
        else state.docs.delete(path);
      }
      const shown = [...side.keys()].find((path) => state.docs.has(path)) ?? (state.docs.has(state.current) ? state.current : [...state.docs.keys()].find(isGame));
      check();
      open(shown);
      undoButtons();
      say(`${how}: ${change.label}`);
    },
  });
  const undo = () => { if (!Editor.history.undo()) say("Nothing to undo."); undoButtons(); };
  const redo = () => { if (!Editor.history.redo()) say("Nothing to redo."); undoButtons(); };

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

  /* The ZIP is named after the game's title ("The Last Lamp" -> the-last-lamp.zip); game.zip when it has none. */
  const zipName = () => {
    const game = [...state.docs.entries()].find(([path]) => isGame(path))?.[1];
    const title = game && !game.error ? Engine.pick(game.meta, "title") : undefined;
    const slug = typeof title === "string" && title.trim() && title.trim() !== "Untitled game" ? Editor.slugOf(title).replace(/[^\p{L}\p{N}_.-]+/gu, "") : "";
    return `${slug || "game"}.zip`;
  };
  const download = () => {
    const name = zipName();
    const link = h("a", { href: URL.createObjectURL(Editor.zip(files())), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    state.saved = new Map(files().map((file) => [file.path, file.text]));
    list();
    say(`Downloaded ${name}.`);
  };

  /* ---------- problems ---------- */

  const watchers = [];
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
    for (const watcher of watchers) watcher(Editor.refs, library, found);
    $("count").textContent = found.length ? `Problems (${found.length})` : "No problems found";
    $("problem-count").textContent = found.length;
    $("show-problems").classList.toggle("warned", found.length > 0);
    $("show-problems").setAttribute("aria-label", found.length ? `${found.length} problems` : "No problems");
    /* Each problem opens its document at the spot it is about, in the view that edits it. */
    $("problems").replaceChildren(...found.map(({ message, where, at }) => h("li", {},
      state.docs.has(where) ? h("button", { type: "button", onclick: () => Editor.reveal({ path: where, trail: at?.trail ?? [], view: at ? Editor.refs.viewOf(at.trail) : null }) }, where) : where, " ", message)));
  };

  /* ---------- play test ---------- */

  /* The real player in a frame, with its own memory so tests never touch your saved runs. */
  /* from: true for the open document, a path, or nothing for the start of the game. */
  const play = (from) => attempt(async () => {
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
    const path = from === true ? state.current : from;
    if (!path || !state.docs.has(path)) return;
    const key = path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();
    const run = game.Engine.session.run;
    run.go(key);
    run.drain();
    game.UI.render();
  });

  /* ---------- panels below 1024 px: documents, problems and more ---------- */

  const PANELS = { "show-list": "documents", "show-problems": "problems-panel", "show-more": "more" };
  const closePanels = (except) => {
    for (const [button, panel] of Object.entries(PANELS)) {
      if (button === except) continue;
      $(panel).classList.remove("open");
      $(button).setAttribute("aria-expanded", "false");
    }
  };
  const togglePanel = (button) => {
    const panel = $(PANELS[button]);
    closePanels(button);
    const open = panel.classList.toggle("open");
    $(button).setAttribute("aria-expanded", String(open));
    if (open) panel.querySelector("input, button, select")?.focus();
  };
  for (const button of Object.keys(PANELS)) $(button).onclick = () => togglePanel(button);
  $("more").addEventListener("click", (event) => { if (event.target.closest("button")) closePanels(); });
  addEventListener("keydown", (event) => { if (event.key === "Escape") closePanels(); });
  /* The phone keyboard must not cover the step's buttons. */
  window.visualViewport?.addEventListener("resize", () => {
    document.documentElement.style.setProperty("--keyboard", `${Math.max(0, innerHeight - visualViewport.height)}px`);
  });

  /* ---------- quick flows and drafts ---------- */

  const showFlow = (shown) => {
    $("flow").hidden = !shown;
    for (const node of [$("form"), $("tabs"), document.querySelector("main > .bar")]) node.hidden = shown;
  };
  Editor.drafts.attach(() => String(pick(state.docs.get("game.md")?.meta, "title") ?? "untitled"));
  Editor.flow.attach({
    host: () => $("flow"),
    show: () => { closePanels(); showFlow(true); },
    hide: (origin) => { showFlow(false); if (origin && state.docs.has(origin)) open(origin); else if (state.current && state.docs.has(state.current)) draw(); list(); },
    documents: () => state.docs,
    finish: (path, doc, type, extras) => createDocument(path, doc, `Created the ${Editor.flows.WORDS[type] ?? type} ${titleOfDoc(path, doc)}`, extras),
    changed: (path, extras = []) => {
      if (path === state.current) keepComments();
      const others = extras.filter((extra) => state.docs.has(extra.path));
      if (others.length) {
        Editor.history.flush();
        const before = new Map(others.map((extra) => [extra.path, structuredClone(state.docs.get(extra.path))]));
        for (const extra of others) extra.apply(state.docs.get(extra.path));
        Editor.history.record(`Changed ${titleOf(path)}`, before, new Map(others.map((extra) => [extra.path, state.docs.get(extra.path)])));
      }
      Editor.history.touched(path); undoButtons(); check(); list();
    },
    open: (path) => { if (path && state.docs.has(path)) open(path); },
    reveal: (at) => Editor.reveal(at),
    say,
  });

  /* ---------- wiring ---------- */

  $("open").onclick = $("open-first").onclick = openFolder;
  $("new-game").onclick = $("new-first").onclick = () => newGame();
  $("to-workshop").onclick = $("to-workshop-more").onclick = () => showMode("workshop");
  const openZip = () => { if (discard()) $("pick-zip").click(); };
  $("open-zip").onclick = $("open-zip-first").onclick = openZip;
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
  $("create").onclick = $("new-item").onclick = () => Editor.flow.start(null, {});
  $("redo-more").onclick = () => redo();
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
  addEventListener("beforeunload", (event) => { if ((state.docs.size && unsaved()) || Editor.popup?.dirty) event.preventDefault(); });
  addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === "s") { event.preventDefault(); if (state.docs.size) save(); return; }
    /* Inside a text box, its own undo applies. */
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if (typing || !state.docs.size) return;
    if (key === "z" && !event.shiftKey) { event.preventDefault(); undo(); }
    else if (key === "y" || (key === "z" && event.shiftKey)) { event.preventDefault(); redo(); }
  });
  $("undo").onclick = undo;
  $("redo").onclick = redo;

  Editor.load = load;
  Editor.state = state;
  /* For the tests: the same operations the buttons perform, without the questions. */
  Editor.test = {
    create: (path, text) => createDocument(path, Editor.readDocument(text)),
    rename: renameDocument,
    remove: removeDocument,
    unsaved,
  };
  /* Several documents changed by one action: one undo entry. */
  const together = (paths, change) => {
    const all = [...new Set([state.current, ...paths])].filter((path) => state.docs.has(path));
    Editor.history.flush();
    const before = new Map(all.map((path) => [path, structuredClone(state.docs.get(path))]));
    change();
    Editor.history.quiet(all);
    Editor.history.record(undefined, before, new Map(all.map((path) => [path, state.docs.get(path)])));
    undoButtons(); check(); list();
  };

  Editor.app = {
    together, createDocument, open, check, isGame, folderOf, stem, titleOfDoc, documents: () => state.docs, say, undoButtons, leavePopups,
    /* For Workshop mode (specs/004-workshop-mode/contracts/shell.md): the same operations as the buttons. */
    save, undo, redo, play, newGame, zipName, openFolder, openZip, showMode, inWorkshop,
    removeDocument, renameDocument, isDirty, library: () => state.library, current: () => state.current,
    onCheck: (watcher) => { watchers.push(watcher); },
  };
})();
