/* The writing side of a card (spec US2): its name and text written straight onto it, its pins as sentences with
   blanks to tap, + Pin, sealed Advanced pins, and a "How this works" tip. Nothing here is a form or a wizard, and
   none of the advanced editor's screens is used (FR-032): results and conditions are edited in place, as lines.
     Editor.workshop.card.render(host, path, env)
   env (from workshop.js): offered() the tools offered now, write(path, fn, create?) one undoable change,
   pick(options) the picker, advanced(at) open the advanced editor at a spot, moreTools(), close(), drafts(path). */
(() => {
  const { pick: field, norm } = Engine;
  const h = (...args) => Editor.h(...args);
  const W = () => Editor.workshop;

  const KIND_WORDS = { game: "The game", place: "Place", scene: "Scene", item: "Item", stat: "Stat", lore: "Lore", list: "List", page: "Page", section: "Section", pile: "Pile" };
  const KIND_ICON = { game: "⭐", place: "📍", scene: "🎭", item: "🎒", stat: "📊", lore: "📜", list: "📋", page: "📄", section: "🗺️", pile: "🃏" };

  const RESULT_WORDS = {
    say: "Tell the player", give: "Give", take: "Take the item", add: "Add", "take away": "Take away", set: "Set",
    go: "Go to", leave: "Leave the scene", end: "End the story", teach: "Teach", remember: "Remember", forget: "Forget",
  };
  const CHECK_WORDS = { carrying: "Carries an item", compare: "A stat compared with a number", flag: "Something remembered", knows: "Knows a lore entry", visited: "Has been to a place" };
  const OPS = [[">=", "is at least"], ["<=", "is at most"], [">", "is more than"], ["<", "is less than"], ["=", "is"], ["!=", "is not"]];

  /* A name as the player sees it: the document's own name, or its file name made readable. */
  const display = (kind, name) => {
    if (!name) return "";
    if (kind === "flag") return name;
    const library = Editor.app?.library?.();
    const found = library?.find(String(name), null);
    if (found) return W().board.titleOf(found.path, Editor.app.documents().get(found.path) ?? { meta: found.meta });
    const words = String(name).split("/").pop().replace(/[-_]+/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  };

  /* ---------- blanks ---------- */

  const nameBlank = (kind, value, choose, env, label) => {
    const shown = display(kind, value);
    return h("button", { type: "button", className: `ws-blank${shown ? "" : " empty"}`, "aria-label": `${label ?? `Choose a ${kind}`}${shown ? `: ${shown}` : ""}`,
      onclick: async () => {
        const result = await env.pick({ kind });
        if (result) choose(result);
      } }, shown || `choose a ${kind === "lore" ? "lore entry" : kind}…`);
  };
  const textBlank = (value, set, placeholder, long = false) => {
    const box = h(long ? "textarea" : "input", { className: "ws-blank-text", value: value ?? "", placeholder: placeholder ?? "", "aria-label": placeholder ?? "Text", ...(long ? { rows: 2 } : { type: "text" }) });
    box.onchange = () => set(box.value.trim());
    return box;
  };
  const numberBlank = (value, set, label, none = false) => {
    const box = h("input", { type: "text", inputMode: "decimal", className: "ws-blank-number", value: value === "none" ? "" : String(value ?? ""), placeholder: none ? "none" : "0", "aria-label": label });
    box.onchange = () => {
      const text = box.value.trim();
      if (!text && none) return set("none");
      const n = Number(text);
      if (text && Number.isFinite(n)) set(n);
      else box.value = value === "none" ? "" : String(value ?? "");
    };
    return box;
  };
  const choiceBlank = (options, value, set, label) => {
    const group = h("span", { className: "ws-choice-group", role: "group", "aria-label": label ?? "Choose" });
    const draw = (now) => group.replaceChildren(...options.map((option) => h("button", {
      type: "button", className: "ws-seg", "aria-pressed": String(option.value === now),
      onclick: () => { set(option.value); draw(option.value); },
    }, option.label)));
    draw(value);
    return group;
  };
  const toggleBlank = (label, value, set) => {
    const button = h("button", { type: "button", className: "ws-seg ws-toggle", "aria-pressed": String(Boolean(value)) }, label);
    button.onclick = () => { const on = button.getAttribute("aria-pressed") !== "true"; button.setAttribute("aria-pressed", String(on)); set(on); };
    return button;
  };
  /* A small menu of choices, as a list of buttons under the button that opened it. */
  const menu = (anchor, label, options, choose) => {
    const list = h("div", { className: "ws-menu", role: "menu", "aria-label": label }, options.map((option) => h("button", {
      type: "button", role: "menuitem", onclick: () => { list.remove(); choose(option.value); },
    }, h("strong", {}, option.label), option.explain ? h("small", {}, option.explain) : null)),
    h("button", { type: "button", role: "menuitem", className: "ws-menu-close", onclick: () => list.remove() }, "Close"));
    anchor.after(list);
    list.querySelector("button")?.focus();
  };

  /* ---------- results, edited as lines ---------- */

  const completeLine = (line) => {
    switch (line.word) {
      case "say": return Boolean(line.text);
      case "give": case "take": return Boolean(line.item);
      case "add": case "take away": return Boolean(line.stat) && line.amount !== "" && line.amount !== undefined;
      case "set": return Boolean(line.stat) && line.value !== "" && line.value !== undefined;
      case "go": return Boolean(line.place);
      case "teach": return Boolean(line.lore);
      case "remember": case "forget": return Boolean(line.flag);
      case "end": return Boolean(line.text);
      case "leave": return true;
    }
    return false;
  };

  const resultsEditor = (part, env) => {
    const box = h("div", { className: "ws-results" });
    let pending = [];
    const commit = (all) => {
      const complete = all.filter(completeLine);
      pending = all.filter((line) => !completeLine(line));
      part.set(complete);
      draw();
    };
    const draw = () => {
      const lines = [...(part.get ? part.get() : part.lines), ...pending];
      const change = (i, patch, create) => {
        if (create) env.pendingCreate = create;
        const all = lines.map((line, j) => (j === i ? { ...line, ...patch } : line));
        commit(all);
      };
      const rows = lines.map((line, i) => {
        const named = (kind, key, label) => nameBlank(kind, line[key], (result) => change(i, { [key]: result.name }, result.create), env, label);
        const bits = [];
        switch (line.word) {
          case "say": bits.push(textBlank(line.text, (text) => change(i, { text }), "What the player is told", true)); break;
          case "give": case "take": bits.push(named("item", "item"), numberBlank(line.amount ?? 1, (amount) => change(i, { amount }), "How many")); break;
          case "add": case "take away": bits.push(numberBlank(line.amount ?? "", (amount) => change(i, { amount }), "How much"), h("span", {}, line.word === "add" ? "to" : "from"), named("stat", "stat")); break;
          case "set": bits.push(named("stat", "stat"), h("span", {}, "to"), numberBlank(line.value ?? "", (value) => change(i, { value }), "Value")); break;
          case "go": bits.push(named("place", "place")); break;
          case "teach": bits.push(named("lore", "lore")); break;
          case "remember": case "forget": bits.push(named("flag", "flag", "What is remembered")); break;
          case "end": bits.push(textBlank(line.title, (title) => change(i, { title }), "Title (optional)"), textBlank(line.text, (text) => change(i, { text }), "The last words", true)); break;
        }
        return h("li", { className: `ws-line${completeLine(line) ? "" : " unfinished"}` },
          h("span", { className: "ws-word" }, RESULT_WORDS[line.word] ?? line.word), ...bits,
          h("button", { type: "button", className: "ws-x", "aria-label": `Remove: ${RESULT_WORDS[line.word] ?? line.word}`, onclick: () => commit(lines.filter((_, j) => j !== i)) }, "✕"));
      });
      const add = h("button", { type: "button", className: "ws-add", "data-coach": "add-result" }, "+ Add a result");
      add.onclick = () => {
        const offered = env.offered();
        const words = Object.keys(RESULT_WORDS).filter((word) => offered.has(W().pins.helpers.WORD_TOOL[word]));
        menu(add, "Results", [...words.map((word) => ({ value: word, label: RESULT_WORDS[word] })), { value: "more", label: "More tools…", explain: "Results you have not unlocked yet" }], (word) => {
          if (word === "more") return env.moreTools();
          const line = { word, ...(word === "give" || word === "take" ? { amount: 1 } : {}) };
          if (completeLine(line)) commit([...lines, line]);
          else { pending.push(line); draw(); }
        });
      };
      box.replaceChildren(h("ul", { className: "ws-lines" }, rows), add);
    };
    draw();
    return box;
  };

  /* ---------- conditions, edited as checks joined by "and" ---------- */

  const completeCheck = (check) => ({
    carrying: Boolean(check.item), flag: Boolean(check.name), knows: Boolean(check.lore), visited: Boolean(check.place),
    compare: W().pins.helpers.sideDone(check.left) && W().pins.helpers.sideDone(check.right),
  })[check.kind] ?? false;

  /* One side of a comparison: a stat, a number or a dice roll, and with the "dice" tool more of them joined by + or −
     ("Nerve + 5 is less than 1d12 − 1"). set(terms) gets the new list of terms. */
  const TERM_NEW = { stat: () => ({ t: "stat", name: "" }), number: () => ({ t: "number", value: 1 }), dice: () => ({ t: "dice", count: 1, sides: 6 }) };
  const TERM_WORDS = { stat: "a stat", number: "a number", dice: "a dice roll" };
  const amountEditor = (terms, set, env, label) => {
    const group = h("span", { className: "ws-amount", role: "group", "aria-label": label });
    const replace = (i, patch) => set(terms.map((term, j) => (j === i ? { ...term, ...patch } : term)));
    const bits = [];
    terms.forEach((term, i) => {
      if (i) bits.push(h("button", { type: "button", className: "ws-seg ws-sign", "aria-label": term.sign < 0 ? "minus (tap for plus)" : "plus (tap for minus)",
        onclick: () => replace(i, { sign: -term.sign }) }, term.sign < 0 ? "−" : "+"));
      const v = term.v;
      if (v.t === "stat") bits.push(nameBlank("stat", v.name, (r) => { if (r.create) env.pendingCreate = r.create; replace(i, { v: { t: "stat", name: r.name } }); }, env));
      else if (v.t === "number") bits.push(numberBlank(v.value, (value) => replace(i, { v: { t: "number", value } }), `${label}: a number`));
      else if (v.t === "dice") {
        const whole = (n, min, fallback) => (Number.isInteger(n) && n >= min ? n : fallback);
        bits.push(h("span", { className: "ws-dice" }, h("span", { className: "ws-word" }, "roll"),
          numberBlank(v.count, (count) => replace(i, { v: { ...v, count: whole(count, 1, v.count) } }), "How many dice"),
          h("span", { className: "ws-word" }, "d"),
          numberBlank(v.sides, (sides) => replace(i, { v: { ...v, sides: whole(sides, 2, v.sides) } }), "Sides on each die")));
      }
    });
    const termName = ({ v }) => (v.t === "stat" ? display("stat", v.name) || "the stat" : v.t === "dice" ? `${v.count}d${v.sides}` : String(v.value));
    if (env.offered().has("dice")) {
      const add = h("button", { type: "button", className: "ws-seg ws-add-term", "data-coach": "add-term", "aria-label": `Add to ${label}: a stat, a number or a dice roll` }, "±");
      add.onclick = () => {
        const options = Object.keys(TERM_NEW).map((kind) => ({ value: `add:${kind}`, label: `+ ${TERM_WORDS[kind]}`, explain: kind === "dice" ? "Rolled again every time this is checked" : "" }));
        if (terms.length === 1) {
          for (const kind of Object.keys(TERM_NEW)) if (kind !== terms[0].v.t) options.push({ value: `swap:${kind}`, label: `Change it to ${TERM_WORDS[kind]}` });
        } else {
          terms.forEach((term, i) => options.push({ value: `remove:${i}`, label: `Remove ${termName(term)}` }));
        }
        menu(group, label, options, (choice) => {
          const [how, kind] = choice.split(":");
          if (how === "swap") set([{ sign: 1, v: TERM_NEW[kind]() }]);
          else if (how === "remove") set(terms.filter((_, j) => j !== Number(kind)).map((term, j) => (j ? term : { ...term, sign: 1 })));
          else set([...terms, { sign: 1, v: TERM_NEW[kind]() }]);
        });
      };
      bits.push(add);
    }
    group.append(...bits);
    return group;
  };

  const conditionEditor = (part, env) => {
    const box = h("div", { className: "ws-condition" });
    let pending = [];
    const read = () => (part.get ? part.get() : part.tree);
    const commit = (items) => {
      const tree = read();
      const complete = items.filter(completeCheck);
      pending = items.filter((item) => !completeCheck(item));
      part.set({ ...(tree.t === "group" ? tree : {}), t: "group", join: "and", not: false, items: complete });
      draw();
    };
    const draw = () => {
      const tree = read();
      const items = [...(tree.t === "group" ? tree.items : []), ...pending];
      const change = (i, patch) => commit(items.map((item, j) => (j === i ? { ...item, ...patch } : item)));
      const rows = items.map((check, i) => {
        const bits = [];
        const negate = (yes, no) => choiceBlank([{ value: false, label: yes }, { value: true, label: no }], Boolean(check.not), (not) => change(i, { not }), "Is it true or not");
        switch (check.kind) {
          case "carrying": bits.push(negate("carries", "does not carry"), nameBlank("item", check.item, (r) => { if (r.create) env.pendingCreate = r.create; change(i, { item: r.name }); }, env)); break;
          case "knows": bits.push(negate("knows", "does not know"), nameBlank("lore", check.lore, (r) => { if (r.create) env.pendingCreate = r.create; change(i, { lore: r.name }); }, env)); break;
          case "visited": bits.push(negate("has been to", "has not been to"), nameBlank("place", check.place, (r) => { if (r.create) env.pendingCreate = r.create; change(i, { place: r.name }); }, env)); break;
          case "flag": bits.push(nameBlank("flag", check.name, (r) => change(i, { name: r.name }), env, "What is remembered"), negate("is remembered", "is not remembered")); break;
          case "compare": {
            const op = h("select", { className: "ws-op", "aria-label": "Compared how" }, OPS.map(([value, label]) => h("option", { value, selected: value === check.op }, label)));
            op.onchange = () => change(i, { op: op.value });
            const { termsOf, sideOf } = W().pins.helpers;
            bits.push(amountEditor(termsOf(check.left) ?? [{ sign: 1, v: TERM_NEW.stat() }], (terms) => change(i, { left: sideOf(terms) }), env, "The left side"), op,
              amountEditor(termsOf(check.right) ?? [{ sign: 1, v: TERM_NEW.number() }], (terms) => change(i, { right: sideOf(terms) }), env, "The right side"));
            break;
          }
        }
        return h("li", { className: `ws-check${completeCheck(check) ? "" : " unfinished"}` }, i ? h("span", { className: "ws-and" }, "and") : null, ...bits,
          h("button", { type: "button", className: "ws-x", "aria-label": "Remove this check", onclick: () => commit(items.filter((_, j) => j !== i)) }, "✕"));
      });
      const add = h("button", { type: "button", className: "ws-add" }, items.length ? "+ and…" : part.optional ? `+ ${part.label ?? "only if"}…` : "+ Choose what it needs…");
      add.onclick = () => {
        const offered = env.offered();
        const kinds = Object.keys(CHECK_WORDS).filter((kind) => offered.has(W().pins.helpers.CHECK_TOOL[kind]));
        menu(add, "Checks", [...kinds.map((kind) => ({ value: kind, label: kind === "compare" && offered.has("dice") ? "Compare stats, sums or dice rolls" : CHECK_WORDS[kind] })), { value: "more", label: "More tools…", explain: "Checks you have not unlocked yet" }], (kind) => {
          if (kind === "more") return env.moreTools();
          const check = { t: "check", kind, not: false, ...(kind === "carrying" ? { count: 1 } : {}), ...(kind === "compare" ? { op: ">=", left: { t: "stat", name: "" }, right: { t: "number", value: 1 } } : {}) };
          pending.push(check);
          draw();
        });
      };
      Editor.fill(box, items.length && part.optional ? h("span", { className: "ws-word" }, part.label ?? "only if") : null, h("ul", { className: "ws-checks" }, rows), add);
    };
    draw();
    return box;
  };

  /* ---------- one pin ---------- */

  const pinView = (instance, env, rerender) => {
    if (instance.advanced) {
      return h("div", { className: "ws-pin advanced" },
        h("span", { className: "ws-seal", "aria-hidden": "true" }, "🔒"),
        h("span", { className: "ws-pin-text" }, h("strong", {}, "Advanced: "), instance.sentence || "Something more"),
        h("button", { type: "button", onclick: () => env.advanced({ trail: instance.trail }) }, "Open in the advanced editor"));
    }
    const body = instance.parts.map((part) => {
      if (!part.blank) return part.note ? h("small", { className: "ws-note-text" }, part.text) : h("span", { className: "ws-word" }, part.text);
      switch (part.blank) {
        case "name": return nameBlank(part.kind, part.value, (result) => { if (result.create) env.pendingCreate = result.create; part.set(result.name); rerender(); }, env);
        case "text": return textBlank(part.value, (text) => part.set(text), part.placeholder);
        case "number": return numberBlank(part.value, (n) => part.set(n), "A number", part.none);
        case "choice": return choiceBlank(part.options, part.value, (value) => part.set(value), "Choose");
        case "toggle": return toggleBlank(part.label, part.value, (on) => part.set(on));
        case "condition": return conditionEditor(part, env);
        case "results": return resultsEditor(part, env);
      }
      return null;
    });
    const fresh = env.isNew?.(instance.pin.tool);
    return h("div", { className: "ws-pin", "data-coach": `pin:${instance.pin.id}` },
      h("div", { className: "ws-pin-text" }, fresh ? h("span", { className: "ws-mark ws-new-to-you" }, "New to you") : null, body,
        fresh ? h("small", { className: "ws-note-text ws-explain" }, instance.pin.explain) : null),
      instance.remove ? h("button", { type: "button", className: "ws-x", "aria-label": `Remove: ${instance.pin.label}`, onclick: () => { instance.remove(); rerender(); } }, "✕") : null);
  };

  /* ---------- the whole writing side ---------- */

  const render = (host, path, env) => {
    const draw = () => {
      const doc = Editor.app.documents().get(path);
      if (!doc) { env.close(); return; }
      const kind = W().board.kindOf(path, doc);
      const isGame = Editor.app.isGame(path);
      const nameKey = isGame ? "title" : "name";
      const named = field(doc.meta, nameKey);
      const fallback = W().board.titleOf(path, { meta: {} });

      const name = h("input", { type: "text", className: "ws-name", "data-coach": "name", value: typeof named === "string" ? named : "",
        placeholder: isGame ? "Title of the game" : fallback, "aria-label": isGame ? "Title of the game" : "Name" });
      name.oninput = () => {
        const key = Object.keys(doc.meta).find((k) => norm(k) === nameKey) ?? nameKey;
        const before = typeof doc.meta[key] === "string" ? doc.meta[key] : "";
        if (name.value.trim()) doc.meta[key] = name.value; else delete doc.meta[key];
        /* The title the player sees is often a heading at the top of the opening text: it follows the title. */
        const heading = isGame && before.trim() ? doc.body.match(/^([ \t]*#[ \t]+)(.*?)[ \t]*$/m) : null;
        if (heading && !doc.body.slice(0, heading.index).trim() && heading[2].trim() === before.trim() && name.value.trim()) {
          doc.body = doc.body.slice(0, heading.index) + heading[1] + name.value.trim() + doc.body.slice(heading.index + heading[0].length);
          text.value = doc.body.trim();
        }
        env.typed(path);
      };
      const text = h("textarea", { className: "ws-text", "data-coach": "text", value: doc.body.trim(), rows: 4,
        placeholder: isGame ? "The first thing the player reads" : "What the player reads here", "aria-label": "Text" });
      const grow = () => { text.style.height = "auto"; text.style.height = `${Math.max(96, text.scrollHeight + 2)}px`; };
      text.oninput = () => { doc.body = text.value; grow(); env.typed(path); };
      requestAnimationFrame(grow);

      const drafts = env.drafts(path);
      for (let i = drafts.length - 1; i >= 0; i--) if (drafts[i].wrote) drafts.splice(i, 1);
      const ctx = { library: Editor.app.library(), write: (fn) => env.write(path, fn) };
      const instances = W().pins.of(doc, kind, ctx).filter((instance) => !instance.pin?.hidden);
      const pins = h("div", { className: "ws-pins" },
        instances.map((instance) => pinView(instance, env, draw)),
        drafts.map((draft) => pinView(draft.instance, env, draw)));

      const addPin = h("button", { type: "button", className: "ws-add-pin", "data-coach": "add-pin" }, "+ Pin");
      addPin.onclick = () => {
        const offers = W().pins.offer(doc, kind, env.offered());
        menu(addPin, "Pins", [...offers.map((def) => ({ value: def.id, label: def.label, explain: def.explain })), { value: "more", label: "More tools…", explain: "Pins you have not unlocked yet" }], (id) => {
          if (id === "more") return env.moreTools();
          const def = offers.find((d) => d.id === id);
          const holder = {};
          holder.instance = def.draft(doc, { ...ctx, write: (fn) => { holder.wrote = true; return env.write(path, fn); } });
          holder.instance.pin = def;
          drafts.push(holder);
          draw();
          host.querySelector(".ws-pins > :last-child button, .ws-pins > :last-child input")?.focus();
        });
      };

      const tip = W().tools.TIPS[kind];
      const options = h("div", { className: "ws-card-menu" },
        h("button", { type: "button", "data-coach": "play", onclick: () => env.play(path) }, "▶ Play from here"),
        isGame ? null : h("button", { type: "button", onclick: () => env.rename(path) }, "Rename file"),
        isGame ? null : h("button", { type: "button", onclick: () => env.remove(path) }, "Delete"),
        h("button", { type: "button", onclick: () => env.advanced({ trail: [] }) }, "Open in the advanced editor"));

      host.replaceChildren(
        h("div", { className: `ws-card-face kind-${kind}` },
          h("div", { className: "ws-card-head" },
            h("button", { type: "button", className: "ws-back", onclick: () => env.close() }, "← Board"),
            h("span", { className: "ws-kind" }, h("span", { "aria-hidden": "true" }, KIND_ICON[kind] ?? "📄"), ` ${KIND_WORDS[kind] ?? kind}`)),
          name, text, pins, addPin,
          tip ? h("details", { className: "ws-tip" }, h("summary", {}, "How this works"), h("p", {}, tip.text), h("p", {}, h("em", {}, `For example: ${tip.example}`))) : null,
          options));
    };
    draw();
    return { redraw: draw };
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.card = { render, display, KIND_WORDS, KIND_ICON };
})();
