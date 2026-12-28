/* Pins: the mechanics of a card, each shown as a short sentence with blanks to tap (spec US2, research R5).
   A pin family registers itself with pins.register(def); pins.of(doc, kind, ctx) collects every instance on a card,
   then turns whatever no pin claimed into sealed Advanced pins, so nothing on a card is hidden or lost (FR-034).

   A pin never parses text itself: effects go through Editor.lines (fromEffects / toEffects) and conditions through
   Editor.condition (read / write), the same models as the advanced editor (Principle III). A pin changes only its
   own key or list entry; Editor.writeDocument rewrites a header only when a value changed (Principle V).

   def: { id, fits: [kind], tool, label, explain, single, find(doc, ctx) -> [instance], add(doc, ctx) }
   instance: { pin, claims: [{ key, index? }], parts: [part], remove?() }
   part: { text } | { blank: "name"|"text"|"number"|"choice"|"results"|"condition"|"toggle", value, set, ... } */
(() => {
  const { norm, pick } = Engine;
  const DEFS = [];
  const keyOf = (meta, name) => Object.keys(meta).find((key) => norm(key) === norm(name)) ?? name;
  const isMap = (value) => value && typeof value === "object" && !Array.isArray(value);
  const LIST_KEYS = (key) => norm(key) === "actions" || Engine.schema.isEffects(key);

  /* ---------- conditions a pin can show ---------- */

  /* A side of a comparison as a sum the card can show: terms joined by + or −, each a stat, a number or a dice roll
     ("Nerve + 5", "1d12 − 1"). termsOf(side) -> [{ sign: 1|-1, v }] or null; sideOf(terms) turns them back into the
     condition model's side (one plain term stays itself; a sum becomes a calculation, read by Editor.calculation). */
  /* remembered: a value read by name, such as a card's own "price" or a pulled "foe.strength" (spec 006). */
  const TERM_KINDS = new Set(["stat", "number", "dice", "remembered"]);
  const flatten = (tree, sign, out) => {
    if (tree.t !== "group" || (tree.op !== "+" && tree.op !== "-") || !tree.items.length) return false;
    return tree.items.every((item, i) => {
      const s = tree.op === "-" && i > 0 ? -sign : sign;
      if (item.t === "group") return flatten(item, s, out);
      if (!TERM_KINDS.has(item.t)) return false;
      out.push(item.t === "number" && item.value < 0 && out.length ? { sign: -s, v: { t: "number", value: -item.value } } : { sign: s, v: item });
      return true;
    });
  };
  const termsOf = (side) => {
    if (!side) return null;
    if (side.t === "terms") return side.terms;
    if (TERM_KINDS.has(side.t)) return [{ sign: 1, v: side }];
    if (side.t !== "calc") return null;
    const out = [];
    return flatten(side.tree, 1, out) && out[0].sign === 1 ? out : null;
  };
  const termDone = ({ v }) => (v.t === "stat" || v.t === "remembered" ? Boolean(v.name) : v.t === "number" ? Number.isFinite(v.value)
    : v.t === "dice" ? Number.isInteger(v.count) && v.count >= 1 && Number.isInteger(v.sides) && v.sides >= 2 : false);
  /* Unfinished terms stay as { t: "terms" } on the card until every one is filled in. */
  const sideOf = (terms) => {
    if (!terms.length || !terms.every(termDone)) return { t: "terms", terms };
    if (terms.length === 1 && terms[0].sign === 1) return terms[0].v;
    const text = terms.map((term, i) => `${i ? (term.sign < 0 ? " - " : " + ") : ""}${Editor.calculation.valueText(term.v)}`).join("");
    return { t: "calc", tree: Editor.calculation.read(text) };
  };
  const sideDone = (side) => side?.t !== "terms" && Boolean(termsOf(side)?.every(termDone));

  const SIMPLE_KINDS = new Set(["carrying", "compare", "flag", "knows", "visited"]);
  const isSimpleCheck = (item) => item.t === "check" && SIMPLE_KINDS.has(item.kind)
    && (item.kind !== "compare" || (Boolean(termsOf(item.left)) && Boolean(termsOf(item.right))));
  /* One group (or a single check) of carrying, compare (sums of stats, numbers and dice), flag, knows or visited,
     all joined by the same word: and, or, xor, nand or nor. */
  const isSimple = (tree) => Boolean(tree) && tree.t === "group" && !tree.not
    && Editor.condition.JOINS.includes(tree.join) && tree.items.every(isSimpleCheck);

  /* The tool each condition check and each result word needs (contracts/pins.md). */
  const CHECK_TOOL = { carrying: "give-take", compare: "stat-change", flag: "flags", knows: "card:lore", visited: "paths" };
  const WORD_TOOL = { say: "write", give: "give-take", take: "give-take", "give from": "tables", add: "stat-change", "take away": "stat-change", set: "stat-change", if: "branch", go: "paths", leave: "card:scene", end: "endings", teach: "card:lore", remember: "flags", forget: "flags" };

  /* ---------- results a pin can show ---------- */

  /* A list of effects as result lines; null when a line cannot be shown on a card (anything locked, or a branch
     whose condition or sides a card cannot show). A branch, "Only if … then … otherwise …", is a line of its own:
     its condition is checked once, when the result happens, so it is the one place dice may be rolled. */
  const showLines = (lines, inBranch = false) => {
    const out = [];
    for (const line of lines) {
      if (line.locked && isMap(line.entry) && Object.keys(line.entry).length === 1 && norm(Object.keys(line.entry)[0]) === "return") out.push({ word: "leave", entry: line.entry, source: line.source });
      else if (line.word === "if") {
        /* One level only: a branch inside a branch is left to an Advanced pin, as it does not fit a phone. */
        if (inBranch || !isSimple(Editor.condition.read(line.condition))) return null;
        const then = showLines(line.then ?? [], true), otherwise = showLines(line.else ?? [], true);
        if (!then || !otherwise) return null;
        out.push({ ...line, then, else: otherwise });
      } else if (line.locked) return null;
      else out.push(line);
    }
    return out;
  };
  const readResults = (value) => showLines(Editor.lines.fromEffects(value));
  /* Result lines back to the effect value; "leave" becomes return: true, kept as written when it was there. */
  const toLines = (lines) => lines.map((line) => (line.word === "leave"
    ? { locked: true, entry: line.entry ?? { return: true }, ...(line.source ? { source: line.source } : {}) }
    : line.word === "if" ? { ...line, then: toLines(line.then ?? []), else: toLines(line.else ?? []) } : line));
  const writeResults = (lines, original) => Editor.lines.toEffects(toLines(lines), original);

  /* ---------- names ---------- */

  /* How to write a document's name so the engine finds only it: its file name, or its path when that is shared. */
  const nameFor = (key, library) => {
    if (!key) return "";
    const id = key.split("/").pop();
    return (library?.byId.get(id) ?? []).length > 1 ? key : id;
  };

  /* ---------- the registry ---------- */

  const register = (def) => { DEFS.push(def); };
  const fitting = (kind) => DEFS.filter((def) => def.fits.includes(kind));

  /* The plain words for something no pin can show. */
  const advancedWords = (kind, key, value, index) => {
    try {
      if (index !== undefined && norm(key) === "actions") {
        const label = isMap(value) ? pick(value, "label") : undefined;
        return label ? `Player can "${label}", with more than the pins can show` : "An action with more than the pins can show";
      }
      if (index !== undefined && isMap(value) && Object.keys(value).length === 1) {
        const [verb] = Object.keys(value);
        return Editor.words.effect(verb, value[verb]);
      }
      if (index !== undefined && isMap(value) && pick(value, "if") !== undefined) return `Only if ${Editor.words.condition(String(pick(value, "if"))).toLowerCase()}, then…`;
      const label = Editor.schema.label(kind === "game" ? "game" : { place: "location" }[kind] ?? kind, key) ?? key;
      if (Engine.schema.role(kind, key) === "condition" && typeof value === "string") return `${label}: ${Editor.words.condition(value)}`;
      if (Engine.schema.isEffects(key)) return `${label}: ${[].concat(value).length} step${[].concat(value).length === 1 ? "" : "s"}`;
      if (typeof value === "string" || typeof value === "number") return `${label}: ${String(value).length > 60 ? `${String(value).slice(0, 59)}…` : value}`;
      if (isMap(value) && Object.values(value).every((v) => typeof v === "number")) return `${label}: ${Object.entries(value).map(([name, n]) => `${n < 0 ? "−" : "+"}${Math.abs(n)} ${name}`).join(", ")}`;
      return label;
    } catch {
      return "Something more";
    }
  };

  /* Every pin on a card, then the Advanced pins. kind: the card's kind. ctx: { library, offered, write, changed }. */
  const of = (doc, kind, ctx = {}) => {
    if (doc.error) return [];
    const instances = [];
    const claimed = new Set();
    const mark = ({ key, index }) => claimed.add(index === undefined ? norm(key) : `${norm(key)}#${index}`);
    for (const def of fitting(kind)) {
      for (const instance of def.find(doc, ctx) ?? []) {
        instance.pin = def;
        instance.claims.forEach(mark);
        instances.push(instance);
      }
    }
    const SKIP = new Set(["name", "type"]);
    for (const [key, value] of Object.entries(doc.meta)) {
      if (SKIP.has(norm(key)) || claimed.has(norm(key))) continue;
      if (LIST_KEYS(key) && Array.isArray(value)) {
        value.forEach((entry, index) => {
          if (claimed.has(`${norm(key)}#${index}`)) return;
          instances.push({ advanced: true, key, index, trail: [key, index], sentence: advancedWords(kind, key, entry, index), claims: [] });
        });
      } else {
        instances.push({ advanced: true, key, trail: [key], sentence: advancedWords(kind, key, value), claims: [] });
      }
    }
    return instances;
  };

  /* What "+ Pin" lists: pins that fit, whose tool is offered, and that are not already there when single. */
  const offer = (doc, kind, offered) => fitting(kind).filter((def) => (!def.tool || offered.has(def.tool))
    && def.draft && !(def.single && (def.find(doc, {}) ?? []).length));

  /* Shared helpers for the pin families. */
  const helpers = {
    keyOf, isMap, isSimple, readResults, writeResults, nameFor, CHECK_TOOL, WORD_TOOL, termsOf, sideOf, sideDone, termDone,
    /* Change the header through ctx (one undoable change in the editor), or directly in the tests. */
    write: (ctx, fn) => (ctx?.write ? ctx.write(fn) : fn()),
    put: (meta, name, value) => {
      const key = keyOf(meta, name);
      if (value === undefined || value === "" || value === null) delete meta[key];
      else meta[key] = value;
    },
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.pins = { register, of, offer, isSimple, list: () => [...DEFS], helpers };
})();
