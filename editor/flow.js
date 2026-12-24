/* Quick flows: building or editing a document one question at a time, one screen per question.
   A flow is data: a list of steps registered by editor/flows/<type>.js. Each step reads its answer out of the
   document and writes it back, touching only its own keys and only when the answer changed, so the rules of
   feature 001 hold (headers rewritten only when a value changes). The runner shows any flow:
     the progress and the summary so far · the question · its control · Back, Skip, Next (or Done)
   Nothing moves on by itself; Next does (Enter too). Things named on the spot are queued and set up next.
   A flow left unfinished becomes a draft (editor/drafts.js). */
(() => {
  const { norm, pick } = Engine;
  const flows = new Map();
  const DEFAULT_FOLDERS = { item: "items", location: "places", scene: "scenes", stat: "stats", lore: "lore", page: "pages", list: "lists" };
  const TYPE_WORDS = { item: "item", location: "place", scene: "scene", stat: "stat", lore: "lore", page: "page", list: "list", game: "game", action: "action" };

  /* ---------- registry ---------- */

  Editor.flows = {
    register: (type, definition) => flows.set(type, { type, ...definition }),
    get: (type) => flows.get(type) ?? null,
    /* What flow a document belongs to. */
    typeOf: (doc, path = "") => {
      if (/(^|\/)game\.md$/i.test(path) && !path.includes("/")) return "game";
      if (Editor.asList?.(doc)) return "list";
      const type = String(pick(doc.meta, "type") ?? "").toLowerCase();
      return flows.has(type) ? type : "page";
    },
    WORDS: TYPE_WORDS,
  };

  /* ---------- controls a step can use ---------- */

  const h = (...args) => Editor.Controls.h(...args);
  const pretty = (text) => { const words = String(text).replace(/[-_]+/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };
  const slugOf = (name) => String(name).trim().toLowerCase().replace(/[<>:"|?*\\/]+/g, "").replace(/\s+/g, "-").replace(/^\.+/, "");

  const controls = {
    /* Tappable options; the chosen one is pressed. Nothing moves on until Next. */
    choose: (options, value, set) => {
      const group = h("div", { className: "choices", role: "group" });
      const draw = (current) => group.replaceChildren(...options.map((option) => h("button", {
        type: "button", className: "choice", "aria-pressed": String(option.value === current),
        onclick: () => { set(option.value); draw(option.value); },
      }, option.icon ? `${option.icon} ${option.label}` : option.label, option.about && h("small", {}, option.about))));
      draw(value);
      return group;
    },
    /* Several options, toggled; a typed name that does not exist can be created (queued). */
    pickMany: (options, value, set, { create, label = "Find", single = false } = {}) => {
      const chosen = new Set(value ?? []);
      const filter = h("input", { type: "search", placeholder: "Find…", "aria-label": label, autocomplete: "off", spellcheck: false });
      const list = h("div", { className: "choices many", role: "group" });
      const draw = () => {
        const wanted = norm(filter.value);
        const shown = options.filter((o) => !wanted || norm(`${o.label} ${o.value}`).includes(wanted));
        const top = shown.length > 12 ? shown.filter((o) => chosen.has(o.value)).concat(shown.filter((o) => !chosen.has(o.value)).slice(0, 12)) : shown;
        const typed = filter.value.trim();
        const exists = options.some((o) => norm(o.label) === wanted || norm(o.value) === wanted);
        list.replaceChildren(...top.map((o) => h("button", {
          type: "button", className: "choice", "aria-pressed": String(chosen.has(o.value)),
          onclick: () => {
            if (single) { const was = chosen.has(o.value); chosen.clear(); if (!was) chosen.add(o.value); }
            else if (chosen.has(o.value)) chosen.delete(o.value); else chosen.add(o.value);
            set([...chosen]); draw();
          },
        }, o.label)), typed && !exists && create && h("button", { type: "button", className: "choice create", onclick: () => {
          const name = create(typed);
          if (single) chosen.clear();
          chosen.add(name);
          options.push({ value: name, label: `${typed} (new)` });
          filter.value = "";
          set([...chosen]);
          draw();
        } }, `+ Create “${typed}”`));
      };
      filter.addEventListener("input", draw);
      draw();
      return h("div", { className: "pick-many" }, options.length > 6 && filter, list);
    },
    text: (value, set, props = {}) => h("input", { value: value ?? "", spellcheck: false, autocomplete: "off", ...props, oninput: (e) => set(e.target.value) }),
    prose: (value, set, props = {}) => h("textarea", { value: value ?? "", rows: 5, className: "prose", ...props, oninput: (e) => set(e.target.value) }),
    /* A number with − and + buttons, or typed. */
    number: (value, set, label) => {
      const box = h("input", { value: String(value ?? ""), inputMode: "numeric", "aria-label": label, className: "amount" });
      const step = (by) => { const n = Number(box.value) || 0; box.value = String(n + by); set(Number(box.value)); };
      box.addEventListener("input", () => set(/^-?\d+$/.test(box.value.trim()) ? Number(box.value) : box.value.trim()));
      return h("span", { className: "amount-part" },
        h("button", { type: "button", className: "step-button", "aria-label": `Less ${label}`, onclick: () => step(-1) }, "−"), box,
        h("button", { type: "button", className: "step-button", "aria-label": `More ${label}`, onclick: () => step(1) }, "+"));
    },
  };

  /* ---------- the steps every flow shares ---------- */

  const TYPES = [
    { value: "location", label: "Place", icon: "📍" }, { value: "scene", label: "Scene", icon: "🎭" },
    { value: "item", label: "Item", icon: "🎒" }, { value: "stat", label: "Stat", icon: "❤️" },
    { value: "lore", label: "Lore", icon: "📜" }, { value: "page", label: "Page", icon: "📄" },
    { value: "list", label: "List", icon: "📋" },
  ];

  const common = {
    type: {
      id: "type", ask: "What is it?", owns: ["type"],
      read: (doc, ctx) => ctx.run.type ?? null,
      write: () => {},
      check: (answer) => (answer ? null : "Choose what it is."),
      control: (answer, set) => controls.choose(TYPES, answer, set),
    },
    name: {
      id: "name", ask: "What is it called?", owns: ["name"],
      read: (doc, ctx) => {
        const own = pick(doc.meta, "name");
        return { name: ctx.run.name ?? (typeof own === "string" ? own : ctx.run.mode === "create" ? "" : pretty(ctx.run.path?.split("/").pop().replace(/\.(md|txt)$/i, "") ?? "")), folder: ctx.run.folder ?? null };
      },
      check: (answer, doc, ctx) => {
        if (!answer.name.trim()) return "Give it a name.";
        if (ctx.run.mode !== "create") return null;
        const slug = slugOf(answer.name);
        if (!slug) return "Give it a name that can be used for a file.";
        const path = pathFor(ctx, answer);
        if (ctx.taken(path)) {
          let n = 2;
          while (ctx.taken(pathFor(ctx, { ...answer, name: `${answer.name} ${n}` }))) n++;
          return `Already used — try “${answer.name} ${n}”.`;
        }
        return null;
      },
      write: (doc, answer, ctx) => {
        const name = answer.name.trim();
        if (ctx.run.mode === "create") {
          ctx.run.name = name;
          ctx.run.folder = answer.folder ?? defaultFolder(ctx);
          ctx.run.path = pathFor(ctx, answer);
        }
        if (Editor.asList?.(doc) || ctx.run.type === "list" || ctx.run.type === "game") return;
        const slug = slugOf(name);
        const fileName = (ctx.run.path ?? "").split("/").pop().replace(/\.(md|txt)$/i, "");
        const key = Editor.Controls.keyOf(doc.meta, "name");
        const wanted = name === pretty(slug) && slug === fileName ? undefined : name;
        if (doc.meta[key] === wanted) return;
        if (wanted === undefined) delete doc.meta[key]; else doc.meta[key] = wanted;
      },
      control: (answer, set, ctx) => {
        const box = controls.text(answer.name, (text) => { answer.name = text; set(answer); where.textContent = shownPath(); }, { "aria-label": "Name", placeholder: "The old mill", className: "big" });
        const shownPath = () => (ctx.run.mode === "create" ? `${pathFor(ctx, answer) || "…"}` : "");
        const where = h("small", { className: "path" }, shownPath());
        const folder = ctx.run.mode === "create" && h("button", { type: "button", className: "link", onclick: () => {
          const next = prompt("Which folder? Leave empty for the top of the game.", answer.folder ?? defaultFolder(ctx));
          if (next === null) return;
          answer.folder = next.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
          set(answer);
          where.textContent = shownPath();
        } }, "change folder");
        return h("div", { className: "name-step" }, box, h("div", { className: "pair" }, where, folder));
      },
    },
    /* The prose: a description, a text, what a stat means. */
    prose: (ask, placeholder = "Write here…") => ({
      id: "prose", ask, owns: [],
      read: (doc) => doc.body,
      write: (doc, answer) => { if (doc.body !== answer) doc.body = answer; },
      part: (doc) => (doc.body.trim() ? { text: `“${doc.body.trim().split("\n")[0].slice(0, 60)}${doc.body.trim().length > 60 ? "…" : ""}”`, sentence: false } : null),
      control: (answer, set) => controls.prose(answer, set, { placeholder, "aria-label": ask }),
    }),
    /* A list of effect or condition lines stored under one key. */
    lines: (id, key, ask, { optional = false, condition = false, words, label, when, quick } = {}) => ({
      id, ask, optional, owns: [key], when, label,
      /* effects lines cannot express, for the summary's "also" */
      also: (doc) => (condition ? [] : Editor.lines.fromEffects(pick(doc.meta, key)).filter((line) => line.locked)
        .map((line) => ({ text: `${label}: ${lockedWords(line)} (more in Actions)`, trail: [Editor.Controls.keyOf(doc.meta, key), line.source.entry], view: "actions" }))),
      read: (doc) => {
        const value = pick(doc.meta, key);
        if (!condition) return Editor.lines.fromEffects(value);
        const lines = Editor.lines.fromCondition(value);
        return lines ?? [{ locked: true, text: value }];
      },
      complete: (lines) => Editor.lines.complete(lines),
      write: (doc, lines) => {
        const k = Editor.Controls.keyOf(doc.meta, key);
        const original = doc.meta[k];
        let next;
        if (condition) {
          if (lines.some((line) => line.locked)) return;
          const was = Editor.lines.fromCondition(original) ?? [];
          if (JSON.stringify(was) === JSON.stringify(lines)) return;
          next = lines.length ? Editor.lines.toCondition(lines) : undefined;
        } else {
          next = Editor.lines.toEffects(lines, original);
          if (next === original) return;
        }
        if (next === undefined) delete doc.meta[k]; else doc.meta[k] = next;
      },
      part: (doc) => {
        const value = pick(doc.meta, key);
        if (value === undefined || value === "") return null;
        if (condition) {
          const lines = Editor.lines.fromCondition(value);
          return { text: `${label}: ${lines ? lines.map(Editor.lines.short).join(", ") : Editor.words.condition(value)}` };
        }
        return { text: `${label}: ${Editor.lines.fromEffects(value).map(Editor.lines.short).join(", ")}` };
      },
      control: (lines, set, ctx) => {
        if (condition && lines[0]?.locked) return h("div", { className: "line locked" }, h("span", { className: "words" }, Editor.words.condition(lines[0].text)),
          ctx.reveal && h("button", { type: "button", className: "link", onclick: () => ctx.reveal([key], "header") }, "Opens in Header"));
        return Editor.lines.control(lines, () => set(lines), { ...ctx, reveal: ctx.reveal && ((line) => ctx.reveal([key, line.source?.entry ?? 0], "actions")) }, { condition, words, quick });
      },
    }),
  };

  /* An effect lines cannot express, in plain words. */
  const lockedWords = (line) => {
    const entry = line.entry;
    if (entry && typeof entry === "object" && pick(entry, "if") !== undefined) return `only if ${Editor.words.condition(pick(entry, "if")).replace(/^./, (c) => c.toLowerCase())}…`;
    const [verb, value] = Object.entries(entry && typeof entry === "object" ? entry : { say: entry })[0] ?? ["say", ""];
    return Editor.words.effect(verb, value);
  };

  /* One action as words: "Grind flour — needs met-peddler → −1 Coin, gives Bread". */
  const actionText = (action) => {
    const label = String(pick(action, "label") ?? "") || "Unnamed action";
    const condition = pick(action, "if");
    const needs = condition ? (Editor.lines.fromCondition(condition)?.map(Editor.lines.short).join(", ") ?? Editor.words.condition(condition)) : "";
    const does = Editor.lines.fromEffects(pick(action, "do")).map(Editor.lines.short).join(", ");
    return `${label}${needs ? ` — needs ${needs}` : ""}${does ? ` → ${does}` : ""}`;
  };
  Editor.flows.actionText = actionText;

  /* What the player can do here: each action is built with its own small flow, inside this one. */
  common.actions = () => ({
    id: "actions", ask: "What can the player do here?", optional: true, owns: ["actions"],
    read: () => null,
    write: () => {},
    part: (doc) => {
      const list = pick(doc.meta, "actions");
      return Array.isArray(list) && list.length ? { text: `Actions: ${list.map((a) => String(pick(a, "label") ?? "…")).join(", ")}` } : null;
    },
    also: (doc) => {
      const key = Editor.Controls.keyOf(doc.meta, "actions");
      const list = Array.isArray(doc.meta[key]) ? doc.meta[key] : [];
      return list.flatMap((action, i) => Editor.lines.fromEffects(pick(action, "do")).filter((line) => line.locked).map((line) => ({
        text: `${pick(action, "label") ?? "An action"}: ${lockedWords(line)} (more in Actions)`,
        trail: [key, i, Editor.Controls.keyOf(action, "do"), line.source.entry], view: "actions",
      })));
    },
    control: (answer, set, ctx, doc) => {
      const key = () => Editor.Controls.keyOf(doc.meta, "actions");
      const list = () => (Array.isArray(doc.meta[key()]) ? doc.meta[key()] : []);
      return h("div", { className: "actions-step" },
        list().map((action, i) => h("div", { className: "pair action-row" },
          h("button", { type: "button", className: "action-summary", onclick: () => ctx.sub("action", { meta: structuredClone(action), body: "" }, (meta) => { const all = list(); all[i] = meta; doc.meta[key()] = all; }) }, actionText(action)),
          h("button", { type: "button", className: "remove", "aria-label": `Remove ${pick(action, "label") ?? "this action"}`, onclick: () => {
            const all = list().filter((_, at) => at !== i);
            if (all.length) doc.meta[key()] = all; else delete doc.meta[key()];
            Editor.flow.redraw();
          } }, "✕"))),
        h("button", { type: "button", className: "add-line", onclick: () => ctx.sub("action", { meta: {}, body: "" }, (meta) => { doc.meta[key()] = [...list(), meta]; }) }, "+ Add an action"));
    },
  });

  const defaultFolder = (ctx) => {
    if (ctx.run.folder !== undefined && ctx.run.folder !== null) return ctx.run.folder;
    const counts = new Map();
    for (const [path, doc] of ctx.documents()) {
      if (path.split("/").length < 2 || Editor.flows.typeOf(doc, path) !== ctx.run.type) continue;
      const folder = path.split("/").slice(0, -1).join("/");
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
    const [best] = [...counts].sort((a, b) => b[1] - a[1]);
    return best ? best[0] : DEFAULT_FOLDERS[ctx.run.type] ?? "";
  };
  const pathFor = (ctx, answer) => {
    const slug = slugOf(answer.name ?? "");
    if (!slug) return "";
    const folder = answer.folder ?? defaultFolder(ctx);
    return `${folder ? folder + "/" : ""}${slug}.md`;
  };

  Editor.flows.common = common;
  Editor.flows.controls = controls;
  Editor.flows.slugOf = slugOf;

  /* ---------- the runner ---------- */

  let app = {}; /* set by app.js: host, show, hide, documents, finish, changed, open, reveal, say */
  let run = null;
  const stack = []; /* a parent flow waiting for a sub-flow (an action inside a place) */

  const blankDocument = () => Editor.readDocument("");

  const context = () => ({
    run,
    refs: Editor.refs,
    documents: () => app.documents?.() ?? new Map(),
    taken: (path) => [...(app.documents?.() ?? new Map()).keys()].some((other) => other.toLowerCase() === path.toLowerCase()),
    queue: (entry) => queue(entry),
    flowContext: { step: run?.currentStep, from: run?.path ? keyOf(run.path) : null, type: run?.type },
    reveal: run?.mode !== "create" && run?.path ? (trail, view) => { const path = run.path; close(); app.reveal?.({ path, trail, view }); } : null,
    sub: (type, doc, onDone) => sub(type, doc, onDone),
  });
  const keyOf = (path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();

  const queue = (entry) => {
    const same = (other) => other.type === entry.type && norm(other.name) === norm(entry.name);
    if (!run || run.queue.some(same) || (run.type === entry.type && norm(run.name ?? "") === norm(entry.name))) return;
    run.queue.push(entry);
    banner();
  };

  /* Which steps apply: "when" only needs the run and the documents, not the whole context. */
  const visibleSteps = () => {
    const light = { run, documents: () => app.documents?.() ?? new Map(), refs: Editor.refs };
    return run.flow.steps.filter((step) => !step.when || step.when(run.doc, light));
  };

  const begin = (state) => {
    run = { queue: [], answer: undefined, ...state };
    run.steps = () => visibleSteps();
    if (run.index === undefined) run.index = 0;
    app.show?.();
    screen();
  };

  /* A new element. type: null asks what it is first. opts: { name, slug, folder, context, queue, origin, draftId } */
  const start = (type = null, opts = {}) => {
    const doc = blankDocument();
    const flow = type ? flows.get(type) : { type: null, steps: [common.type] };
    const state = { mode: "create", flow, type, doc, name: opts.name ?? null, folder: opts.folder ?? null, queue: opts.queue ?? [], origin: opts.origin ?? null, draftId: opts.draftId ?? null, context: opts.context ?? null };
    if (type) {
      applyType(doc, type);
      flows.get(type).defaults?.(doc, opts.context ?? {}, state);
      state.index = flow.steps.findIndex((step) => step.id !== "type");
    }
    begin(state);
  };

  const applyType = (doc, type) => {
    if (type === "list") { doc.asList = true; return; }
    if (["location", "scene", "item", "stat", "lore"].includes(type)) doc.meta.type = type;
  };

  /* A whole flow over an existing document (the game itself after New game). */
  const fill = (path, type) => {
    const doc = app.documents().get(path);
    if (!doc) return;
    begin({ mode: "fill", flow: flows.get(type), type, doc, path });
  };

  /* One step of an existing document, from its card. */
  const editStep = (path, stepId) => {
    const doc = app.documents().get(path);
    if (!doc) return;
    const type = Editor.flows.typeOf(doc, path);
    const flow = flows.get(type);
    const step = flow?.steps.find((s) => s.id === stepId);
    if (!step) return;
    begin({ mode: "edit", flow: { type, steps: [step] }, type, doc, path, origin: path });
  };

  /* A flow inside a flow: an action of the place being built. onDone(meta) receives the action. */
  const sub = (type, doc, onDone) => {
    stack.push(run);
    run = null;
    begin({ mode: "sub", flow: flows.get(type), type, doc, onDone });
  };

  const resume = (id) => {
    const draft = Editor.drafts.get(id);
    if (!draft) return;
    const doc = blankDocument();
    doc.meta = draft.meta ?? {};
    doc.body = draft.body ?? "";
    if (draft.asList) doc.asList = true;
    const flow = flows.get(draft.type);
    const index = Math.max(0, flow.steps.findIndex((step) => step.id === draft.step));
    begin({ mode: "create", flow, type: draft.type, doc, name: draft.name ?? null, folder: draft.folder ?? null, path: draft.path ?? null, queue: draft.queue ?? [], draftId: id, index, origin: draft.origin ?? null });
  };

  const saveDraft = () => {
    if (!run || run.mode !== "create" || !run.type) return;
    run.draftId ??= Editor.drafts.newId();
    Editor.drafts.save({
      id: run.draftId, type: run.type, step: run.steps()[run.index]?.id ?? "name", meta: run.doc.meta, body: run.doc.body, asList: Boolean(run.doc.asList),
      name: run.name, folder: run.folder, path: run.path, queue: run.queue, origin: run.origin,
    });
  };

  /* Leaving: an unfinished new element and everything queued behind it become drafts. */
  const leave = () => {
    if (!run) return;
    if (run.mode === "sub") { run = stack.pop() ?? null; if (run) screen(); else app.hide?.(); return; }
    if (run.mode === "create" && run.type) {
      saveDraft();
      for (const entry of run.queue) Editor.drafts.save({ id: Editor.drafts.newId(), type: entry.type, step: "name", meta: {}, body: "", name: entry.name, queue: [] });
    }
    close();
  };
  const close = () => {
    const origin = run?.mode === "edit" || run?.mode === "fill" ? run.path : null;
    run = null;
    stack.length = 0;
    app.hide?.(origin);
  };

  /* Done: the document joins the game (or the edit is kept), then the next queued flow, or back to the card. */
  const finish = () => {
    const done = run;
    if (done.mode === "sub") {
      run = stack.pop();
      done.onDone(done.doc.meta);
      screen();
      return;
    }
    /* Changes this flow makes to other documents (lore taught at a place...) go with it as one change. */
    const extras = done.flow.extra?.(done.doc, done) ?? [];
    if (done.mode === "create") {
      app.finish?.(done.path, done.doc, done.type, extras);
      if (done.draftId) Editor.drafts.remove(done.draftId);
    } else app.changed?.(done.path, extras);
    const origin = done.origin ?? done.path;
    run = null;
    if (done.queue.length) {
      const [next, ...rest] = done.queue;
      start(next.type, { name: next.name, folder: null, context: next.context, queue: rest, origin });
      return;
    }
    stack.length = 0;
    app.hide?.();
    app.open?.(origin);
  };

  /* ---------- the step screen ---------- */

  const sentence = () => {
    if (!run.type) return "Something new";
    return Editor.summary?.sentence(run.doc, run.path ?? `new.md`, run.type, run.name) ?? "";
  };
  const banner = () => {
    const node = app.host?.()?.querySelector(".queue-banner");
    if (!node || !run) return;
    const [next, ...rest] = run.queue;
    node.textContent = next ? `Next: set up the ${TYPE_WORDS[next.type] ?? next.type} ${next.name}${rest.length ? ` · ${rest.length} more after this` : ""}` : "";
    node.hidden = !next;
  };

  const screen = () => {
    const host = app.host?.();
    if (!host || !run) return;
    const steps = run.steps();
    const step = steps[run.index];
    if (!step) return finish();
    run.currentStep = step.id;
    const ctx = context();
    let answer = step.read(run.doc, ctx);
    const set = (value) => { answer = value; problem.textContent = ""; };
    const problem = h("p", { className: "step-problem", role: "alert" });
    /* Before the type is chosen, the rest of the flow is not known yet: always Next. */
    const choosingType = run.mode === "create" && !run.type;
    const last = !choosingType && run.index === steps.length - 1;
    const rest = steps.slice(run.index + 1);
    const restOptional = !choosingType && !last && rest.length > 0 && rest.every((s) => s.optional);
    const isEdit = run.mode === "edit";

    const next = (andFinish) => {
      const issue = step.check?.(answer, run.doc, ctx) ?? (step.complete && !step.complete(answer) ? "Fill in every part." : null);
      if (issue) { problem.textContent = issue; return; }
      if (step.id === "type" && run.mode === "create" && !run.type) {
        run.type = answer;
        run.flow = flows.get(answer);
        applyType(run.doc, answer);
        run.flow.defaults?.(run.doc, run.context ?? {}, run);
        run.index = run.flow.steps.findIndex((s) => s.id !== "type");
        saveDraft();
        return screen();
      }
      step.write(run.doc, answer, ctx);
      if (andFinish || last || isEdit) return finish();
      run.index++;
      saveDraft();
      screen();
    };
    const back = () => {
      if (run.index === 0 || isEdit) return run.mode === "create" && run.type ? leave() : run.mode === "sub" ? leave() : close();
      run.index--;
      screen();
    };
    const skip = () => { if (last) finish(); else { run.index++; saveDraft(); screen(); } };

    const body = h("div", { className: "step-body" }, step.control(answer, set, ctx, run.doc));
    const question = h("h2", { id: "step-question", tabIndex: -1 }, step.ask);
    const progress = choosingType ? "1 of …" : `${run.index + 1} of ${steps.length}`;
    const node = h("div", { className: "step-screen", role: "region", "aria-labelledby": "step-question",
      onkeydown: (event) => {
        if (event.key !== "Enter" || event.target.tagName === "TEXTAREA" || event.target.closest?.("button, .picker")) return;
        event.preventDefault();
        next(false);
      } },
      h("div", { className: "step-head" },
        h("div", { className: "bar" },
          h("span", { className: "progress" }, isEdit ? "Change one thing" : progress),
          h("span", { className: "grow" }),
          h("button", { type: "button", className: "leave", onclick: leave, "aria-label": "Leave this flow" }, run.mode === "create" ? "✕ Leave" : "✕ Cancel")),
        h("p", { className: "step-summary" }, sentence()),
        h("p", { className: "queue-banner", role: "status", hidden: true }),
        question),
      body,
      problem,
      h("div", { className: "step-bar" },
        h("button", { type: "button", className: "back", onclick: back }, run.index === 0 || isEdit ? "Cancel" : "← Back"),
        h("span", { className: "grow" }),
        step.optional && !isEdit && h("button", { type: "button", className: "skip", onclick: skip }, "Skip"),
        restOptional && !isEdit && h("button", { type: "button", className: "done-early", onclick: () => next(true) }, "Done"),
        h("button", { type: "button", className: "main next", onclick: () => next(false) }, last || isEdit ? "Done" : "Next →")));
    host.replaceChildren(node);
    banner();
    question.focus({ preventScroll: true });
  };

  Editor.flow = {
    /* attach({ host, show, hide, documents, finish, changed, open, reveal, say }) — by app.js */
    attach: (options) => { app = options; },
    get active() { return Boolean(run); },
    get state() { return run; },
    start, fill, editStep, resume, leave, sub,
    redraw: () => screen(),
  };
})();
