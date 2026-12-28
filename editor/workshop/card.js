/* The writing side of a card (spec US2): its name and text written straight onto it, its pins as sentences with
   blanks to tap, + Pin, sealed Advanced pins, and a "How this works" tip. Nothing here is a form or a wizard, and
   none of the advanced editor's screens is used (FR-032): results and conditions are edited in place, as lines.
     Editor.workshop.card.render(host, path, env)
   This file holds what the card knows and does; its elements are in editor/elements/workshop/ (card-face, pin,
   results, result-list, condition, amount, the blanks and menu).
   env (from workshop.js): offered() the tools offered now, write(path, fn, create?) one undoable change,
   pick(options) the picker, advanced(at) open the advanced editor at a spot, moreTools(), close(), drafts(path). */
(() => {
  const { pick: field, norm } = Engine;
  const W = () => Editor.workshop;
  const mount = (name, props, options) => Editor.ui.mount(`workshop/${name}`, props, options);

  /* "More tools…" at the end of a list of choices, only while some tool is still locked. */
  const moreTools = (explain) => (W().tools.allUnlocked(W().profile.get()) ? [] : [{ value: "more", label: "More tools…", explain }]);

  const KIND_WORDS = { game: "The game", place: "Place", scene: "Scene", item: "Item", stat: "Stat", lore: "Lore", list: "List", page: "Page", section: "Section", pile: "Pile", table: "Table" };
  const KIND_ICON = { game: "⭐", place: "📍", scene: "🎭", item: "🎒", stat: "📊", lore: "📜", list: "📋", page: "📄", section: "🗺️", table: "🎲", pile: "🃏" };

  const RESULT_WORDS = {
    say: "Tell the player", give: "Give", take: "Take the item", "give from": "Give one from a table", add: "Add", "take away": "Take away", set: "Set",
    if: "Only if… otherwise", go: "Go to", leave: "Leave the scene", end: "End the story", teach: "Teach", remember: "Remember", forget: "Forget",
  };
  const CHECK_WORDS = { carrying: "Carries an item", compare: "A stat compared with a number", flag: "Something remembered", knows: "Knows a lore entry", visited: "Has been to a place" };
  const OPS = [[">=", "is at least"], ["<=", "is at most"], [">", "is more than"], ["<", "is less than"], ["=", "is"], ["!=", "is not"]];

  /* A name as the player sees it: the document's own name, or its file name made readable. */
  const display = (kind, name) => {
    if (!name) return "";
    if (kind === "flag") return name;
    /* A name a pull stores (spec 006): "foe (pulled)", or "(not found)" when no pull gives it any more. */
    if (/^\{\{.+\}\}$/.test(String(name).trim())) {
      const shown = Editor.workshop.stored.shown(String(name).trim(), Editor.workshop.currentCard?.());
      return shown ? `${shown} (pulled)` : `${String(name).replace(/[{}]/g, "").trim()} (not found)`;
    }
    const library = Editor.app?.library?.();
    const found = library?.find(String(name), null);
    if (found) return W().board.titleOf(found.path, Editor.app.documents().get(found.path) ?? { meta: found.meta });
    const words = String(name).split("/").pop().replace(/[-_]+/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  };

  /* A small menu of choices, as a list of buttons under the button that opened it (editor/elements/workshop/menu.html). */
  const menu = (anchor, label, options, choose) => {
    const list = mount("menu", { label, options, choose });
    anchor.after(list);
    list.querySelector("button")?.focus();
  };

  /* ---------- results, edited as lines ---------- */

  const completeLine = (line) => {
    switch (line.word) {
      case "say": return Boolean(line.text);
      case "give": case "take": return Boolean(line.item);
      case "give from": return Boolean(line.table);
      case "add": case "take away": return Boolean(line.stat) && line.amount !== "" && line.amount !== undefined;
      case "set": return Boolean(line.stat) && line.value !== "" && line.value !== undefined;
      case "go": return Boolean(line.place);
      case "teach": return Boolean(line.lore);
      case "remember": case "forget": return Boolean(line.flag);
      case "end": return Boolean(line.text);
      case "leave": return true;
      case "if": return Boolean(line.condition);
    }
    return false;
  };

  /* The "+ Add a result" menu. Words that come in pairs are one entry with a switch on the line: an item is given
     or taken, a stat is added to (+), taken from (−) or set (=), a flag is remembered or forgotten. */
  const RESULT_MENU = [
    { word: "say", label: "Tell the player" },
    { word: "give", label: "± An item", explain: "Give it to the player, or take it away" },
    { word: "add", label: "± A stat", explain: "Add to it, take from it, or set it" },
    { word: "give from", label: "Give one from a table…", explain: "Drawn each time this happens: the weights apply" },
    { word: "remember", label: "± A flag", explain: "Remember that something happened, or forget it" },
    { word: "go", label: "Go to" }, { word: "leave", label: "Leave the scene" }, { word: "end", label: "End the story" },
    { word: "teach", label: "Teach" }, { word: "if", label: "Only if… otherwise" },
  ];
  const ROW_WORDS = { "give from": "Give one from", say: "Tell the player", go: "Go to", leave: "Leave the scene", end: "End the story", teach: "Teach", if: "Only if" };
  const ITEM_OPS = [{ value: "give", label: "Give" }, { value: "take", label: "Take" }];
  const STAT_OPS = [{ value: "add", label: "+", aria: "Add" }, { value: "take away", label: "−", aria: "Take away" }, { value: "set", label: "=", aria: "Set to" }];
  const FLAG_OPS = [{ value: "remember", label: "Remember" }, { value: "forget", label: "Forget" }];
  /* A stat line switched between add, take away and set keeps its number. */
  const restat = (line, word) => {
    const { amount, value, ...rest } = line;
    const n = line.word === "set" ? value : amount;
    return word === "set" ? { ...rest, word, value: n } : { ...rest, word, amount: n };
  };
  const noSources = (key, value) => (key === "source" ? undefined : value);
  /* Paths to a line: [3] is the fourth line, [3, "then", 0] the first line under its "then". As text: "3.then.0". */
  const pathKey = (path) => path.join(".");
  const pathOf = (text) => (text === "" ? [] : text.split(".").map((step) => (/^\d+$/.test(step) ? Number(step) : step)));

  /* One editor owns the whole list, the two sides of every branch included, so a line can move anywhere in it (☰:
     drag it, or tap for a menu). Unfinished lines stay on the card only; what is finished is saved at once.
     editor/elements/workshop/results.html draws it, and sets model.draw. */
  const results = (part, env) => {
    const model = { draw: () => {} };
    const read = () => (part.get ? part.get() : part.lines) ?? [];
    let tree = read();
    let saved = JSON.stringify(tree, noSources);

    const listAt = (listPath) => {
      let node = tree;
      for (let i = 0; i < listPath.length; i += 2) {
        const line = node[listPath[i]];
        if (!line) return [];
        node = line[listPath[i + 1]] ??= [];
      }
      return node;
    };
    const lineAt = (path) => listAt(path.slice(0, -1))[path.at(-1)];
    const clean = (list) => list.filter(completeLine).map((line) => (line.word === "if" ? { ...line, then: clean(line.then ?? []), else: clean(line.else ?? []) } : line));
    /* After saving, the finished lines are read back (with where they now come from), unfinished ones kept in place. */
    const merge = (local, fresh) => {
      const out = [];
      let j = 0;
      for (const line of local) {
        if (!completeLine(line)) { out.push(line); continue; }
        const now = fresh[j++];
        if (!now || now.word !== line.word) return null;
        if (line.word !== "if") { out.push(now); continue; }
        const then = merge(line.then ?? [], now.then ?? []), otherwise = merge(line.else ?? [], now.else ?? []);
        if (!then || !otherwise) return null;
        out.push({ ...now, then, else: otherwise });
      }
      return j === fresh.length ? out : null;
    };
    /* Where lines came from, dropped: for a list written afresh in its own order (after a move, or a save that did
       not read back as written). */
    const unsourced = (line) => {
      const { source, ...rest } = line;
      return rest.word === "if" ? { ...rest, then: (rest.then ?? []).map(unsourced), else: (rest.else ?? []).map(unsourced) } : rest;
    };
    const save = () => {
      const finished = clean(tree);
      const text = JSON.stringify(finished, noSources);
      if (text === saved) return;
      part.set(finished);
      const fresh = read();
      const merged = merge(tree, fresh);
      if (merged) { tree = merged; saved = JSON.stringify(clean(tree), noSources); return; }
      /* The save was refused (the # comments question answered No) or does not read back the same: the lines stay as
         they are on the card, so nothing being edited disappears under the author's finger. */
      tree = tree.map(unsourced);
      saved = JSON.stringify(fresh, noSources);
    };
    const change = (path, patch, create) => {
      if (create) env.pendingCreate = create;
      const list = listAt(path.slice(0, -1)), i = path.at(-1);
      list[i] = typeof patch === "function" ? patch(list[i]) : { ...list[i], ...patch };
      save();
      model.draw();
    };
    /* A change from a branch's checks is saved without drawing the list again, so the checks keep what is unfinished. */
    const quiet = (path, patch) => {
      const list = listAt(path.slice(0, -1)), i = path.at(-1);
      if (!list[i]) return;
      list[i] = { ...list[i], ...patch };
      save();
      const line = lineAt(path);
      if (line) model.unfinished?.(pathKey(path), !completeLine(line));
    };
    const remove = (path) => { listAt(path.slice(0, -1)).splice(path.at(-1), 1); save(); model.draw(); };

    const move = (from, toList, toIndex) => {
      const line = lineAt(from);
      if (line.word === "if" && toList.length) return; /* one level of branches only */
      const source = listAt(from.slice(0, -1)), dest = listAt(toList), i = from.at(-1);
      source.splice(i, 1);
      const at = source === dest && toIndex > i ? toIndex - 1 : toIndex;
      dest.splice(at, 0, line);
      dest.forEach((entry, k) => { dest[k] = unsourced(entry); });
      save();
      model.draw();
    };
    const branchName = (line) => {
      const words = line.condition ? Editor.words.condition(line.condition).replace(/^./, (c) => c.toLowerCase()) : "…";
      return `"only if ${words.length > 28 ? `${words.slice(0, 27)}…` : words}"`;
    };
    const moveMenu = (anchor, path) => {
      const listPath = path.slice(0, -1), i = path.at(-1), list = listAt(listPath), line = list[i];
      const options = [];
      if (i > 0) options.push({ value: () => move(path, listPath, i - 1), label: "Move up" });
      if (i < list.length - 1) options.push({ value: () => move(path, listPath, i + 2), label: "Move down" });
      if (listPath.length) {
        const [b, side] = listPath;
        const other = side === "then" ? "else" : "then";
        options.push({ value: () => move(path, [b, other], listAt([b, other]).length), label: `To "${other === "then" ? "then" : "otherwise"}"` });
        options.push({ value: () => move(path, [], b), label: "Out of the branch, above it" });
        options.push({ value: () => move(path, [], b + 1), label: "Out of the branch, below it" });
      } else if (line.word !== "if") {
        list.forEach((other, j) => {
          if (other.word !== "if") return;
          options.push({ value: () => move(path, [j, "then"], listAt([j, "then"]).length), label: `Into "then" of ${branchName(other)}` });
          options.push({ value: () => move(path, [j, "else"], listAt([j, "else"]).length), label: `Into "otherwise" of ${branchName(other)}` });
        });
      }
      if (!options.length) options.push({ value: () => {}, label: "Nowhere to move it yet", explain: "Add another result first" });
      menu(anchor, "Move this result", options, (run) => run());
    };
    /* The "+ Add a result" menu for one list. */
    const addMenu = (anchor, listPath) => {
      const offered = env.offered();
      /* A branch inside a branch is left to the advanced editor: one level fits a phone. */
      const words = RESULT_MENU.filter((entry) => offered.has(W().pins.helpers.WORD_TOOL[entry.word]) && !(entry.word === "if" && listPath.length));
      menu(anchor, "Results", [...words.map((entry) => ({ value: entry.word, label: entry.label,
        explain: entry.word === "if" ? (offered.has("dice") ? "Checked once, when this happens: the place for a dice roll" : "Checked once, when this happens") : entry.explain ?? "" })),
      ...moreTools("Results you have not unlocked yet")], (word) => {
        if (word === "more") return env.moreTools();
        listAt(listPath).push({ word, ...(word === "give" ? { amount: 1 } : {}), ...(word === "if" ? { condition: "", then: [], else: [] } : {}) });
        save();
        model.draw();
      });
    };
    /* Where a dragged line would land, from the point under the finger: { node, cls, list, index } or null. */
    const dropAt = (box, own, path, x, y) => {
      const under = box.ownerDocument.elementFromPoint(x, y);
      if (!under || !box.contains(under) || own.contains(under)) return null;
      const moving = lineAt(path);
      const li = under.closest(".ws-line");
      if (li && box.contains(li)) {
        const at = pathOf(li.dataset.path), rect = li.getBoundingClientRect(), after = y > rect.top + rect.height / 2;
        const list = at.slice(0, -1);
        if (moving.word === "if" && list.length) return null;
        return { node: li, cls: after ? "ws-drop-after" : "ws-drop-before", list, index: at.at(-1) + (after ? 1 : 0) };
      }
      const host = under.closest(".ws-results");
      if (!host || !box.contains(host)) return null;
      const list = pathOf(host.dataset.list);
      if (moving.word === "if" && list.length) return null;
      return { node: host, cls: "ws-drop-into", list, index: listAt(list).length };
    };
    Object.assign(model, { get tree() { return tree; }, listAt, lineAt, change, quiet, remove, move, moveMenu, addMenu, dropAt, env });
    return model;
  };

  /* ---------- conditions, edited as checks joined by "and" ---------- */

  const completeCheck = (check) => ({
    carrying: Boolean(check.item), flag: Boolean(check.name), knows: Boolean(check.lore), visited: Boolean(check.place),
    compare: W().pins.helpers.sideDone(check.left) && W().pins.helpers.sideDone(check.right),
  })[check.kind] ?? false;

  const TERM_NEW = { stat: () => ({ t: "stat", name: "" }), number: () => ({ t: "number", value: 1 }), dice: () => ({ t: "dice", count: 1, sides: 6 }), value: () => ({ t: "remembered", name: "" }) };
  const TERM_WORDS = { stat: "a stat", number: "a number", dice: "a dice roll", value: "a value" };

  /* The checks of one condition (editor/elements/workshop/condition.html draws them, and sets model.draw). Unfinished
     checks stay on the card only; the finished ones are saved at once. */
  const conditions = (part, env) => {
    const model = { draw: () => {}, pending: [] };
    const read = () => (part.get ? part.get() : part.tree);
    /* How the checks are joined: one word for all of them (and, or, xor, nand, nor). Kept here too, so a join chosen
       while the second check is still unfinished is not lost. */
    model.join = read()?.items?.length > 1 ? read().join : "and";
    model.items = () => {
      const tree = read();
      if (tree?.t === "group" && tree.items.length > 1) model.join = tree.join;
      return [...(tree.t === "group" ? tree.items : []), ...model.pending];
    };
    model.commit = (items) => {
      const tree = read();
      const complete = items.filter(completeCheck);
      model.pending = items.filter((item) => !completeCheck(item));
      part.set({ ...(tree.t === "group" ? tree : {}), t: "group", join: model.join, not: false, items: complete });
      model.draw();
    };
    model.joinMenu = (anchor) => menu(anchor, "How the checks are joined",
      Editor.condition.CONNECTIONS.map((c) => ({ value: c.join, label: c.label, explain: c.about })), (value) => {
        model.join = value;
        model.commit([...(read().t === "group" ? read().items : []), ...model.pending]);
      });
    model.addMenu = (anchor) => {
      const offered = env.offered();
      const kinds = Object.keys(CHECK_WORDS).filter((kind) => offered.has(W().pins.helpers.CHECK_TOOL[kind]));
      menu(anchor, "Checks", [...kinds.map((kind) => ({ value: kind, label: kind === "compare" && offered.has("dice") ? (part.dice ? "Compare stats, sums or dice rolls" : "Compare stats or sums") : CHECK_WORDS[kind] })), ...moreTools("Checks you have not unlocked yet")], (kind) => {
        if (kind === "more") return env.moreTools();
        model.pending.push({ t: "check", kind, not: false, ...(kind === "carrying" ? { count: 1 } : {}), ...(kind === "compare" ? { op: ">=", left: { t: "stat", name: "" }, right: { t: "number", value: 1 } } : {}) });
        model.draw();
      });
    };
    return model;
  };

  /* The "±" menu of one side of a comparison: add a stat, a number or (where the check is made once) a dice roll;
     change the only term, or remove one. */
  const termName = ({ v }) => (v.t === "stat" ? display("stat", v.name) || "the stat" : v.t === "dice" ? `${v.count}d${v.sides}`
    : v.t === "remembered" ? Editor.workshop.stored.shown(v.name, Editor.workshop.currentCard?.()) ?? v.name : String(v.value));
  const termMenu = (anchor, terms, set, label, dice) => {
    /* Dice only where the check is made once, when something happens (an "Only if… otherwise" result): a condition
       on an action, a lock or a hidden place is read every time the screen is drawn, and the engine refuses dice there. */
    /* A value (its price, foe's strength) is offered when the card or a pull gives one (spec 006). */
    const values = Editor.workshop.stored.numbers(Editor.workshop.currentCard?.()).length > 0;
    const kinds = Object.keys(TERM_NEW).filter((kind) => (kind !== "dice" || dice) && (kind !== "value" || values));
    const options = kinds.map((kind) => ({ value: `add:${kind}`, label: `+ ${TERM_WORDS[kind]}`, explain: kind === "dice" ? "Rolled once, when this happens" : "" }));
    if (terms.length === 1) {
      for (const kind of kinds) if (TERM_NEW[kind]().t !== terms[0].v.t) options.push({ value: `swap:${kind}`, label: `Change it to ${TERM_WORDS[kind]}` });
    } else {
      terms.forEach((term, i) => options.push({ value: `remove:${i}`, label: `Remove ${termName(term)}` }));
    }
    menu(anchor, label, options, (choice) => {
      const [how, kind] = choice.split(":");
      if (how === "swap") set([{ sign: 1, v: TERM_NEW[kind]() }]);
      else if (how === "remove") set(terms.filter((_, j) => j !== Number(kind)).map((term, j) => (j ? term : { ...term, sign: 1 })));
      else set([...terms, { sign: 1, v: TERM_NEW[kind]() }]);
    });
  };

  /* ---------- the whole writing side ---------- */

  /* The "+ Pin" menu: the pins this card can take, and More tools…; a chosen pin starts as a draft on the card. */
  const pinMenu = (anchor, doc, kind, ctx, path, env, drafts, done) => {
    const offers = W().pins.offer(doc, kind, env.offered());
    menu(anchor, "Pins", [...offers.map((def) => ({ value: def.id, label: def.label, explain: def.explain })), ...moreTools("Pins you have not unlocked yet")], (id) => {
      if (id === "more") return env.moreTools();
      const def = offers.find((d) => d.id === id);
      const holder = {};
      holder.instance = def.draft(doc, { ...ctx, write: (fn) => { holder.wrote = true; return env.write(path, fn); } });
      holder.instance.pin = def;
      drafts.push(holder);
      done();
    });
  };

  /* The writing side of the card of path, drawn into host; { redraw } draws it again from the files. */
  const render = (host, path, env) => {
    const face = mount("card-face", { path, env });
    host.replaceChildren(face);
    return { redraw: () => Editor.ui.instance(face).redraw() };
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.card = {
    render, display, KIND_WORDS, KIND_ICON, CHECK_WORDS,
    RESULT_WORDS, ROW_WORDS, ITEM_OPS, STAT_OPS, FLAG_OPS, OPS, TERM_NEW,
    completeLine, completeCheck, restat, pathKey, pathOf, results, conditions, termMenu, pinMenu, menu,
  };
})();
