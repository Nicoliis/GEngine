/* Effect and condition lines: a word from a fixed list, then only the parts that word needs.
     add Food 5   take away Nerve 2   give Bread 1   needs Coin at least 2
   A line always means exactly what its parts say: there is no free text to interpret. The mapping to what the
   engine reads is fixed and lossless (specs/002-sharp-quick-editor/research.md R4): reading effects into lines
   and writing them back gives the very same value, and anything lines cannot express is kept untouched. */
(() => {
  const { norm, pick } = Engine;

  /* The words, and the parts each one needs, in order. */
  const WORDS = {
    add: ["stat", "amount"], "take away": ["stat", "amount"], set: ["stat", "value"],
    give: ["item", "amount"], take: ["item", "amount"], teach: ["lore"],
    remember: ["flag"], forget: ["flag"], go: ["place"], say: ["text"], end: ["title", "text"],
  };
  const NEEDS = { flag: ["flag"], stat: ["stat", "compare", "value"], item: ["item", "amount"], lore: ["lore"], been: ["place"] };
  const PARTS_OF = (line) => (line.word === "needs" ? ["what", ...NEEDS[line.what] ?? []] : WORDS[line.word] ?? []);
  const KIND_OF_PART = { stat: "stat", item: "item", lore: "lore", flag: "flag", place: "place" };

  const isName = (value) => typeof value === "string" && value.trim() && !value.includes("{{") && !Engine.isCommand(value);
  const readable = (value) => {
    if (typeof value === "number") return true;
    if (typeof value !== "string" || !value.trim() || value.includes("{{") || Engine.isCommand(value)) return false;
    try { Engine.parseExpression(value); return true; } catch { return false; }
  };
  /* "−1d4" and -2 are a "take away"; the amount itself is kept positive. */
  const signed = (value) => {
    if (typeof value === "number") return value < 0 ? ["take away", -value] : ["add", value];
    const text = String(value).trim();
    if (text.startsWith("-")) return ["take away", asAmount(text.slice(1).trim())];
    return ["add", asAmount(text.replace(/^\+/, "").trim())];
  };
  const asAmount = (text) => (/^(0|[1-9]\d*)(\.\d+)?$/.test(String(text)) ? Number(text) : String(text));
  const negative = (amount) => (typeof amount === "number" ? -amount : `-${amount}`);

  /* ---------- effects ---------- */

  /* One effect entry -> its lines, or null when lines cannot express it. */
  const entryLines = (entry) => {
    if (typeof entry === "string") return entry ? [{ word: "say", text: entry }] : null;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const keys = Object.keys(entry);
    if (keys.length !== 1) return null;
    const [key] = keys;
    const verb = norm(key);
    const value = entry[key];
    const map = value && typeof value === "object" && !Array.isArray(value);
    switch (verb) {
      case "stats":
        if (!map || !Object.keys(value).length) return null;
        if (!Object.values(value).every(readable)) return null;
        return Object.entries(value).map(([stat, amount]) => { const [word, n] = signed(amount); return { word, stat, amount: n }; });
      case "set":
        if (!map || !Object.keys(value).length || !Object.values(value).every(readable)) return null;
        return Object.entries(value).map(([stat, v]) => ({ word: "set", stat, value: asAmount(v) }));
      case "gain": case "lose": {
        const word = verb === "gain" ? "give" : "take";
        if (map) return Object.values(value).every(readable) && Object.keys(value).length ? Object.entries(value).map(([item, n]) => ({ word, item, amount: asAmount(n) })) : null;
        if (typeof value === "string" && isName(value)) return [{ word, item: value, amount: 1 }];
        return null;
      }
      case "learn": case "flag": case "unflag": case "go": {
        const word = { learn: "teach", flag: "remember", unflag: "forget", go: "go" }[verb];
        const part = { learn: "lore", flag: "flag", unflag: "flag", go: "place" }[verb];
        if (typeof value !== "string" || !isName(value) || value.includes(",")) return null;
        return [{ word, [part]: value }];
      }
      case "say": return typeof value === "string" && value ? [{ word: "say", text: value }] : null;
      case "end":
        if (typeof value === "string") return [{ word: "end", title: "", text: value }];
        if (map && Object.keys(value).every((k) => ["title", "text"].includes(norm(k)))) return [{ word: "end", title: String(pick(value, "title") ?? ""), text: String(pick(value, "text") ?? "") }];
        return null;
    }
    return null;
  };

  const listOf = (value) => (value === undefined || value === null || value === "" ? [] : Array.isArray(value) ? value : [value]);

  /* value: one effect, a list of effects, or a sentence -> lines (unexpressible entries become locked lines). */
  const fromEffects = (value) => listOf(value).flatMap((entry, i) => {
    const lines = entryLines(entry);
    if (!lines) return [{ locked: true, entry, source: { entry: i } }];
    return lines.map((line, part) => ({ ...line, source: { entry: i, part } }));
  });

  /* Lines that follow each other and share a verb are written as one entry, as an author would. */
  const buildEntries = (lines) => {
    const out = [];
    const last = () => out[out.length - 1];
    for (const line of lines) {
      if (line.locked) { out.push(line.entry); continue; }
      const amount = line.amount === "" || line.amount === undefined ? 1 : asAmount(line.amount);
      switch (line.word) {
        case "add": case "take away": {
          const value = line.word === "add" ? amount : negative(amount);
          if (last() && Object.keys(last()).length === 1 && last().stats && !(line.stat in last().stats)) last().stats[line.stat] = value;
          else out.push({ stats: { [line.stat]: value } });
          break;
        }
        case "set":
          if (last() && Object.keys(last()).length === 1 && last().set && !(line.stat in last().set)) last().set[line.stat] = asAmount(line.value);
          else out.push({ set: { [line.stat]: asAmount(line.value) } });
          break;
        case "give": case "take": {
          const verb = line.word === "give" ? "gain" : "lose";
          out.push({ [verb]: amount === 1 ? line.item : { [line.item]: amount } });
          break;
        }
        case "teach": out.push({ learn: line.lore }); break;
        case "remember": out.push({ flag: line.flag }); break;
        case "forget": out.push({ unflag: line.flag }); break;
        case "go": out.push({ go: line.place }); break;
        case "say": out.push({ say: line.text }); break;
        case "end": out.push({ end: line.title ? { title: line.title, text: line.text } : line.text }); break;
      }
    }
    return out;
  };

  const strip = (lines) => JSON.stringify(lines.map(({ source, ...rest }) => (rest.locked ? { locked: true } : rest)));

  /* lines -> the effect value to store. Entries whose lines did not change are kept as the same objects,
     and when nothing changed at all the original value itself is returned. */
  const toEffects = (lines, original) => {
    const before = fromEffects(original);
    if (strip(lines) === strip(before)) return original;
    const entries = listOf(original);
    const out = [];
    entries.forEach((entry, i) => {
      const now = lines.filter((line) => line.source?.entry === i);
      if (!now.length) return;
      const was = before.filter((line) => line.source.entry === i);
      if (strip(now) === strip(was)) out.push(entry);
      else out.push(...buildEntries(now));
    });
    out.push(...buildEntries(lines.filter((line) => !line.source)));
    if (!out.length) return undefined;
    return out.length === 1 && original !== undefined && !Array.isArray(original) ? out[0] : out;
  };

  /* ---------- conditions ---------- */

  const leaf = (node) => {
    const not = node.t === "not";
    const inner = not ? node.of : node;
    if (inner.t === "names") {
      const [arg, count] = inner.args;
      if (!isName(arg ?? "")) return null;
      if (inner.name === "flag") return { word: "needs", what: "flag", flag: arg, not };
      if (inner.name === "has" && (count === undefined || /^[1-9]\d*$/.test(count))) return { word: "needs", what: "item", item: arg, amount: count === undefined ? 1 : Number(count), not };
      if (inner.name === "knows" && inner.args.length === 1) return { word: "needs", what: "lore", lore: arg, not };
      if (inner.name === "visited" && inner.args.length === 1) return { word: "needs", what: "been", place: arg, not };
      return null;
    }
    if (!not && node.t === "two" && (node.op === ">=" || node.op === "<=") && node.left.t === "word" && !node.left.word.includes(".")
      && node.right.t === "value" && typeof node.right.value === "number")
      return { word: "needs", what: "stat", stat: node.left.word, compare: node.op === ">=" ? "at least" : "at most", value: node.right.value };
    return null;
  };

  /* A condition -> lines, or null when it is not a plain "and" of things lines can say. */
  const fromCondition = (text) => {
    if (text === undefined || text === null || String(text).trim() === "") return [];
    if (typeof text !== "string") return null;
    let tree;
    try { tree = Engine.parseExpression(text); } catch { return null; }
    const leaves = [];
    const walk = (node) => {
      if (node.t === "two" && node.op === "and") { walk(node.left); walk(node.right); }
      else leaves.push(node);
    };
    walk(tree);
    const lines = leaves.map(leaf);
    return lines.every(Boolean) ? lines : null;
  };

  const toCondition = (lines) => lines.map((line) => {
    const not = line.not ? "not " : "";
    switch (line.what) {
      case "flag": return `${not}flag(${line.flag})`;
      case "item": return `${not}has(${line.item}${Number(line.amount) > 1 ? `, ${line.amount}` : ""})`;
      case "lore": return `${not}knows(${line.lore})`;
      case "been": return `${not}visited(${line.place})`;
      case "stat": return `${line.stat} ${line.compare === "at most" ? "<=" : ">="} ${line.value}`;
    }
    return "";
  }).join(" and ");

  /* ---------- words ---------- */

  const pretty = (name) => { const words = String(name).split("/").pop().replace(/[-_]+/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };
  const display = (kind, name) => {
    if (!name) return "…";
    const found = kind === "stat"
      ? Editor.refs?.entities("stat").find((stat) => norm(stat.name.split("/").pop()) === norm(name))
      : Editor.refs?.entity(kind === "place" ? "place" : kind, name);
    return found?.display ?? pretty(name);
  };
  const MINUS = "−";

  /* The shortest words for a line, as summaries show it: "+5 Food", "−2 Nerve", "gives Bread". */
  const short = (line) => {
    if (line.locked) return Editor.words?.effect(Object.keys(line.entry ?? {})[0] ?? "say", Object.values(line.entry ?? {})[0] ?? line.entry) ?? "…";
    const n = (amount) => (Number(amount) === 1 ? "" : `${amount} `);
    switch (line.word) {
      case "add": return `+${line.amount} ${display("stat", line.stat)}`;
      case "take away": return `${MINUS}${line.amount} ${display("stat", line.stat)}`;
      case "set": return `${display("stat", line.stat)} = ${line.value}`;
      case "give": return `gives ${n(line.amount)}${display("item", line.item)}`;
      case "take": return `takes ${n(line.amount)}${display("item", line.item)}`;
      case "teach": return `teaches ${display("lore", line.lore)}`;
      case "remember": return `remembers ${line.flag}`;
      case "forget": return `forgets ${line.flag}`;
      case "go": return `goes to ${display("place", line.place)}`;
      case "say": return `says “${String(line.text).length > 40 ? String(line.text).slice(0, 39) + "…" : line.text}”`;
      case "end": return `ends: ${line.title || line.text}`;
      case "needs": {
        const no = line.not ? "not " : "";
        if (line.what === "flag") return `${no}${line.flag}`;
        if (line.what === "stat") return `${display("stat", line.stat)} ${line.compare === "at most" ? "≤" : "≥"} ${line.value}`;
        if (line.what === "item") return `${line.not ? "without" : "has"} ${n(line.amount)}${display("item", line.item)}`;
        if (line.what === "lore") return `${line.not ? "does not know" : "knows"} ${display("lore", line.lore)}`;
        if (line.what === "been") return `${line.not ? "has not been to" : "has been to"} ${display("place", line.place)}`;
      }
    }
    return "";
  };

  const describe = (line) => {
    if (line.word === "needs") return Editor.words.condition(toCondition([line]));
    const [entry] = buildEntries([line]);
    const [verb, value] = Object.entries(entry ?? { say: "" })[0];
    return Editor.words.effect(verb, value);
  };

  /* Every part filled in, and every amount readable. */
  const complete = (lines) => lines.every((line) => line.locked || PARTS_OF(line).every((part) => {
    const value = line[part];
    if (value === undefined || value === null || String(value).trim() === "") return part === "title";
    if (part === "amount" || part === "value") return readable(typeof value === "number" ? value : String(value));
    return true;
  }));

  /* ---------- the line editor ---------- */

  const recent = {}; /* kind -> names used lately in this session, newest first */
  const used = (kind, name) => { const list = (recent[kind] ??= []); const at = list.findIndex((n) => norm(n) === norm(name)); if (at >= 0) list.splice(at, 1); list.unshift(name); };

  /* Names of one kind, the most recently used first. */
  const namesOf = (kind) => {
    const entities = (Editor.refs?.entities(kind === "place" ? "place" : kind) ?? []).filter((e) => !e.dynamic);
    const options = entities.map((e) => ({ value: kind === "flag" || kind === "unlock" ? e.display : e.doc ? Editor.seekers?.nameToWrite(e) ?? e.doc.split("/").pop() : e.name, label: e.display }));
    const rank = (o) => { const at = (recent[kind] ?? []).findIndex((n) => norm(n) === norm(o.value)); return at < 0 ? Infinity : at; };
    return options.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
  };

  const FLOW_OF = { stat: "stat", item: "item", lore: "lore", place: "location" };
  const KIND_WORDS = { stat: "stat", item: "item", lore: "lore", place: "place", flag: "flag" };

  /* A name part: typed, or picked from the game's names (recent first), or created and set up next. */
  const picker = (kind, value, set, ctx, label) => {
    const h = Editor.Controls.h;
    const box = h("input", { value: value ? (kind === "flag" ? value : display(kind, value)) : "", "aria-label": label, placeholder: KIND_WORDS[kind], spellcheck: false, autocomplete: "off", className: "part name-part" });
    const options = h("div", { className: "part-options", role: "listbox", hidden: true });
    let chosen = value;
    const choose = (name, created) => {
      chosen = name;
      box.value = kind === "flag" ? name : display(kind, name) + (created ? " (new)" : "");
      options.hidden = true;
      used(kind, name);
      set(name);
    };
    const show = () => {
      const typed = box.value.trim();
      const wanted = norm(typed);
      const all = namesOf(kind);
      const match = all.filter((o) => !wanted || norm(`${o.label} ${o.value}`).includes(wanted)).slice(0, 6);
      const exists = all.some((o) => norm(o.value) === wanted || norm(o.label) === wanted);
      options.replaceChildren(
        ...match.map((o) => h("button", { type: "button", role: "option", className: "part-option", onclick: () => choose(o.value) }, o.label)),
        typed && !exists && h("button", { type: "button", role: "option", className: "part-option create", onclick: () => {
          const name = kind === "flag" ? typed : typed.toLowerCase().replace(/[<>:"|?*\\/]+/g, "").replace(/\s+/g, "-");
          if (FLOW_OF[kind]) ctx.queue?.({ type: FLOW_OF[kind], name: typed, slug: name, context: ctx.flowContext ?? null });
          choose(name, Boolean(FLOW_OF[kind]));
        } }, kind === "flag" ? `Use the new flag “${typed}”` : `Create the ${KIND_WORDS[kind]} ${typed}`),
      );
      options.hidden = !options.children.length;
    };
    box.addEventListener("focus", show);
    box.addEventListener("input", () => { chosen = ""; set(""); show(); });
    box.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !options.hidden && options.firstElementChild) { event.preventDefault(); event.stopPropagation(); options.firstElementChild.click(); }
      if (event.key === "Escape") options.hidden = true;
    });
    box.addEventListener("blur", () => setTimeout(() => { options.hidden = true; if (!chosen) box.value = box.value; }, 200));
    return h("div", { className: "picker" }, box, options);
  };

  /* An amount: − and + buttons, or typed (whole numbers or dice). */
  const amountPart = (line, key, onChange, label) => {
    const h = Editor.Controls.h;
    const box = h("input", { value: String(line[key] ?? ""), inputMode: "text", "aria-label": label, className: "part amount", spellcheck: false });
    const step = (by) => {
      const now = Number(line[key]);
      if (!Number.isFinite(now)) return;
      line[key] = Math.max(key === "amount" ? 1 : -Infinity, now + by);
      box.value = String(line[key]);
      onChange();
    };
    box.addEventListener("input", () => {
      const text = box.value.trim();
      /* a negative amount on an "add" line is a "take away" (and the reverse), with the amount kept positive */
      if (key === "amount" && /^-/.test(text) && (line.word === "add" || line.word === "take away")) {
        line.word = line.word === "add" ? "take away" : "add";
        line[key] = asAmount(text.slice(1).trim());
        onChange(true);
        return;
      }
      line[key] = text === "" ? "" : asAmount(text);
      box.classList.toggle("invalid", text !== "" && !readable(text));
      onChange();
    });
    return h("span", { className: "amount-part" },
      h("button", { type: "button", className: "step-button", "aria-label": `Less ${label}`, onclick: () => step(-1) }, "−"),
      box,
      h("button", { type: "button", className: "step-button", "aria-label": `More ${label}`, onclick: () => step(1) }, "+"));
  };

  /* When the word changes, the parts the new word shares are kept. */
  const SHARED = { amount: ["value"], value: ["amount"] };
  const rekey = (line, word, what) => {
    const old = { ...line };
    const next = { word, ...(word === "needs" ? { what: what ?? "flag", not: false } : {}), ...(line.source ? { source: line.source } : {}) };
    for (const part of PARTS_OF(next)) {
      if (part === "what" || part === "not") continue;
      if (old[part] !== undefined) next[part] = old[part];
      else for (const other of SHARED[part] ?? []) if (old[other] !== undefined) next[part] = old[other];
      if (next[part] === undefined) next[part] = part === "amount" ? 1 : part === "compare" ? "at least" : part === "value" ? 1 : "";
    }
    return next;
  };

  /* The editor for a list of lines. options.condition: conditions (the "needs" word) instead of effects.
     options.words: limit the words offered (for example only add / take away for "while carried"). */
  const control = (lines, onChange, ctx = {}, options = {}) => {
    const h = Editor.Controls.h;
    const host = h("div", { className: "lines" });
    const words = options.condition ? ["needs"] : options.words ?? Object.keys(WORDS);
    const quickKinds = options.quick ?? (options.quickStats ? ["stat"] : []);
    const draw = (focusLast) => {
      host.replaceChildren(
        ...lines.map((line, i) => {
          const remove = h("button", { type: "button", className: "remove", "aria-label": "Remove this line", onclick: () => { lines.splice(i, 1); onChange(); draw(); } }, "✕");
          if (line.locked) return h("div", { className: "line locked" },
            h("span", { className: "words" }, short(line)),
            ctx.reveal && h("button", { type: "button", className: "link", onclick: () => ctx.reveal(line) }, "Opens in Actions"));
          const changed = (redraw) => { onChange(); if (redraw) draw(); else sentence.textContent = short(line); };
          const sentence = h("small", { className: "line-words" }, short(line));
          const wordPick = options.condition
            ? h("select", { className: "part word", "aria-label": "Needs what", onchange: (e) => { lines[i] = rekey(line, "needs", e.target.value); onChange(); draw(); } },
                Object.keys(NEEDS).map((what) => h("option", { value: what, selected: line.what === what }, `needs ${what === "been" ? "to have been to" : what === "item" ? "an item" : what === "lore" ? "lore" : `a ${what}`}`)))
            : h("select", { className: "part word", "aria-label": "What happens", onchange: (e) => { lines[i] = rekey(line, e.target.value); onChange(); draw(); } },
                words.map((word) => h("option", { value: word, selected: line.word === word }, word)));
          const parts = PARTS_OF(line).filter((part) => part !== "what").map((part) => {
            if (KIND_OF_PART[part]) return picker(KIND_OF_PART[part], line[part], (name) => { line[part] = name; changed(); }, { ...ctx, flowContext: { word: line.word, ...(ctx.flowContext ?? {}) } }, part);
            if (part === "amount" || part === "value") return amountPart(line, part, changed, part === "value" ? "Value" : "Amount");
            if (part === "compare") return h("select", { className: "part", "aria-label": "At least or at most", onchange: (e) => { line.compare = e.target.value; changed(); } },
              ["at least", "at most"].map((c) => h("option", { value: c, selected: line.compare === c }, c)));
            return h("input", { className: "part text", value: line[part] ?? "", "aria-label": part === "title" ? "Title of the ending" : "Text", placeholder: part === "title" ? "title (optional)" : "text",
              oninput: (e) => { line[part] = e.target.value; changed(); } });
          });
          const negate = line.word === "needs" && line.what !== "stat" && h("select", { className: "part", "aria-label": "Has or has not", onchange: (e) => { line.not = e.target.value === "not"; changed(); } },
            h("option", { value: "", selected: !line.not }, "is"), h("option", { value: "not", selected: Boolean(line.not) }, "is not"));
          return h("div", { className: "line" }, h("div", { className: "line-parts" }, wordPick, negate, parts, remove), sentence);
        }),
        /* one tap on a stat, an item or a flag starts a line for it */
        quickKinds.length > 0 && h("div", { className: "quick-stats", role: "group", "aria-label": "Add in one tap" },
          quickKinds.flatMap((kind) => namesOf(kind).map((o) => h("button", { type: "button", className: "chip", onclick: () => {
            used(kind, o.value);
            lines.push(kind === "stat" ? { word: "add", stat: o.value, amount: 1 } : kind === "item" ? { word: "give", item: o.value, amount: 1 } : { word: "needs", what: "flag", flag: o.value, not: false });
            onChange(); draw();
            if (kind === "stat") host.querySelectorAll(".line input.amount")[host.querySelectorAll(".line input.amount").length - 1]?.focus();
          } }, o.label)))),
        h("button", { type: "button", className: "add-line", onclick: () => {
          lines.push(options.condition ? rekey({}, "needs", "flag") : rekey({}, words[0]));
          onChange(); draw(true);
        } }, options.condition ? "+ add a condition" : "+ add a line"),
      );
      if (focusLast) host.querySelectorAll(".line:not(.locked) .part.word")[lines.length - 1]?.focus();
    };
    draw();
    return host;
  };

  Editor.lines = { WORDS, NEEDS, partsOf: PARTS_OF, fromEffects, toEffects, fromCondition, toCondition, describe, short, complete, control, used, namesOf, buildEntries };
})();
