/* Pins made of results: "Player can …" (an action), "On entering …" (on-enter, or on-first-enter with "the first
   time only"), "When used …" (an item's on-use) and "When it runs out …" (a stat's on-empty).
   Results are read and written with Editor.lines; a list holding a branch or anything lines cannot say is left to
   an Advanced pin, whole. An action's other keys (blocked, once, free) are kept exactly as written. */
(() => {
  const { pick, norm } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, isMap, isSimple, readResults, writeResults, write, put } = helpers;
  const ACTION_KEYS = new Set(["label", "if", "do", "blocked", "once", "free"]);

  /* ---------- Player can ---------- */

  const conditionPart = (tree, set) => ({ blank: "condition", label: "only if", tree, set, optional: true });

  const action = (doc, ctx, start) => {
    let index = start; /* a draft learns its index once its first answer makes the action */
    const list = () => doc.meta[keyOf(doc.meta, "actions")];
    const entry = index === undefined ? null : list()[index];
    const label = entry ? String(pick(entry, "label") ?? "") : "";
    const condition = entry ? pick(entry, "if") : undefined;
    const results = entry ? readResults(pick(entry, "do")) : [];
    /* Make the action on the first answer, then change only its own keys. */
    const change = (fn) => write(ctx, () => {
      let target = index === undefined ? null : list()?.[index];
      if (!target) {
        const key = keyOf(doc.meta, "actions");
        doc.meta[key] = [...(Array.isArray(doc.meta[key]) ? doc.meta[key] : []), { label: label || "Look around", do: [] }];
        index = doc.meta[key].length - 1;
        target = doc.meta[key][index];
      }
      fn(target);
    });
    const notes = [];
    if (entry && pick(entry, "blocked") !== undefined) notes.push({ text: `(shown greyed while it cannot be done: "${pick(entry, "blocked")}")`, note: true });
    if (entry && pick(entry, "once") === true) notes.push({ text: "(only once)", note: true });
    if (entry && pick(entry, "free") === true) notes.push({ text: "(does not take a turn)", note: true });
    return {
      claims: index === undefined ? [] : [{ key: "actions", index }],
      parts: [
        { text: "Player can" },
        { blank: "text", value: label, placeholder: "What can the player do?", set: (text) => change((target) => put(target, "label", text)) },
        { ...conditionPart(condition === undefined ? Editor.condition.read("") : Editor.condition.read(condition),
          (tree) => change((target) => put(target, "if", Editor.condition.write(tree, pick(target, "if"))))),
          get: () => Editor.condition.read(index === undefined ? "" : pick(list()[index], "if") ?? "") },
        { blank: "results", lines: results, set: (lines) => change((target) => put(target, "do", writeResults(lines, pick(target, "do")) ?? [])),
          get: () => (index === undefined ? [] : readResults(pick(list()[index], "do")) ?? []) },
        ...notes,
      ],
      remove: index === undefined ? null : () => write(ctx, () => {
        const key = keyOf(doc.meta, "actions");
        doc.meta[key].splice(index, 1);
        if (!doc.meta[key].length) delete doc.meta[key];
      }),
    };
  };

  const showable = (entry) => isMap(entry) && typeof pick(entry, "label") === "string"
    && Object.keys(entry).every((key) => ACTION_KEYS.has(norm(key)))
    && (pick(entry, "if") === undefined || (typeof pick(entry, "if") === "string" && isSimple(Editor.condition.read(pick(entry, "if")))))
    && readResults(pick(entry, "do")) !== null;

  register({
    id: "player-can", fits: ["place", "scene"], tool: "actions", label: "Player can…", explain: "Something the player can do here, and what happens.",
    find: (doc, ctx) => {
      const list = doc.meta[keyOf(doc.meta, "actions")];
      if (!Array.isArray(list)) return [];
      return list.map((entry, index) => (showable(entry) ? action(doc, ctx, index) : null)).filter(Boolean);
    },
    draft: (doc, ctx) => action(doc, ctx, undefined),
  });

  /* ---------- lists of results under one key ---------- */

  const listPin = ({ id, fits, tool, words, explain, keys }) => {
    const instance = (doc, ctx, key) => {
      const value = key ? doc.meta[keyOf(doc.meta, key)] : undefined;
      let current = key ?? keys[0];
      const parts = [{ text: words }];
      if (keys.length > 1) parts.push({ blank: "toggle", label: "the first time only", value: norm(current) === norm(keys[1]), set: (on) => write(ctx, () => {
        const from = keyOf(doc.meta, current);
        const to = on ? keys[1] : keys[0];
        if (from === to || doc.meta[from] === undefined) { current = to; return; }
        if (doc.meta[keyOf(doc.meta, to)] !== undefined) return; /* both exist: never overwrite one with the other */
        const kept = doc.meta[from];
        delete doc.meta[from];
        doc.meta[to] = kept;
        current = to;
      }) });
      parts.push({ blank: "results", lines: key ? readResults(value) : [], set: (lines) => write(ctx, () => put(doc.meta, current, writeResults(lines, doc.meta[keyOf(doc.meta, current)]))),
        get: () => readResults(doc.meta[keyOf(doc.meta, current)]) ?? [] });
      return {
        claims: key ? [{ key }] : [],
        parts,
        remove: key ? () => write(ctx, () => delete doc.meta[keyOf(doc.meta, current)]) : null,
      };
    };
    register({
      id, fits, tool, label: words, explain, single: keys.length === 1,
      find: (doc, ctx) => keys.filter((key) => doc.meta[keyOf(doc.meta, key)] !== undefined && readResults(doc.meta[keyOf(doc.meta, key)]) !== null)
        .map((key) => instance(doc, ctx, key)),
      draft: (doc, ctx) => instance(doc, ctx, null),
    });
  };

  listPin({ id: "on-start", fits: ["game"], tool: "actions", words: "When play begins:", explain: "Once, before the first place: set stats to their starting values, give what the player starts with.", keys: ["on-start"] });
  listPin({ id: "on-enter", fits: ["place", "scene"], tool: "actions", words: "On entering:", explain: "What happens each time the player arrives, or only the first time.", keys: ["on-enter", "on-first-enter"] });
  listPin({ id: "when-used", fits: ["item"], tool: "card:item", words: "When used:", explain: "What happens when the player uses it.", keys: ["on-use"] });
  listPin({ id: "runs-out", fits: ["stat"], tool: "endings", words: "When it runs out:", explain: "What happens when it reaches its lowest value.", keys: ["on-empty"] });
})();
