/* Facts about a game, worked out from its files after every check: the one input to health, quests, badges and
   suggestions (research R8). It reads only the index of references and the engine's library, so it agrees with
   what the checker and play see. Unfinished elements (drafts) are not in the library, so they never count.
   "Can be met" and "reachable ending" are judged from what the files say, not by playing the game. */
(() => {
  const { pick, norm, toList } = Engine;

  const listOf = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);
  const isMap = (value) => value && typeof value === "object" && !Array.isArray(value);
  const used = (entity, how) => (entity?.uses?.[how] ?? []).filter((ref) => !ref.dynamic).length > 0;

  /* What one list of effects does, as a signature: the stats and items it changes, where it goes, whether it ends. */
  const signature = (effects) => {
    const out = new Set();
    const visit = (value) => {
      for (const entry of listOf(value)) {
        if (!isMap(entry)) continue;
        for (const [key, inner] of Object.entries(entry)) {
          const verb = norm(key);
          if (verb === "stats" || verb === "set") for (const stat of Object.keys(isMap(inner) ? inner : {})) out.add(`stat:${norm(stat)}`);
          else if (verb === "gain" || verb === "lose") for (const item of isMap(inner) ? Object.keys(inner) : toList(inner)) out.add(`${verb}:${norm(String(item))}`);
          else if (verb === "go") out.add(`go:${norm(String(inner))}`);
          else if (verb === "end") out.add("end");
          else if (verb === "then" || verb === "else") visit(inner);
        }
      }
    };
    visit(effects);
    return [...out].sort().join(",");
  };

  /* Every effect list of a document: actions' "do", and every on-* key. */
  const effectLists = (meta) => {
    const lists = [];
    for (const [key, value] of Object.entries(meta ?? {})) {
      if (norm(key) === "actions") for (const action of listOf(value)) { if (isMap(action)) lists.push(pick(action, "do")); }
      else if (Engine.schema.isEffects(key)) lists.push(value);
    }
    return lists;
  };
  const hasBranch = (value) => listOf(value).some((entry) => isMap(entry) && pick(entry, "if") !== undefined
    && (pick(entry, "then") !== undefined || pick(entry, "else") !== undefined) && pick(entry, "label") === undefined
    || (isMap(entry) && (hasBranch(pick(entry, "then")) || hasBranch(pick(entry, "else")))));
  /* How many branches ("if … then … else") a list of effects holds, nested ones included. */
  const branchCount = (value) => listOf(value).reduce((sum, entry) => {
    if (!isMap(entry)) return sum;
    const here = pick(entry, "if") !== undefined && (pick(entry, "then") !== undefined || pick(entry, "else") !== undefined) && pick(entry, "label") === undefined ? 1 : 0;
    return sum + here + branchCount(pick(entry, "then")) + branchCount(pick(entry, "else"));
  }, 0);
  const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
  const hasDice = (value) => JSON.stringify(value ?? null).match(/\d*d\d+/i) !== null;
  /* A dice roll in a condition: 1d12, 2d6, d20 (not part of a longer word). */
  const DICE = /(^|[^\p{L}\p{N}_.])\d*d\d+(?![\p{L}\p{N}_])/iu;
  const CONDITION_KEYS = new Set(["if", "access", "hidden", "unless"]);
  const conditionTexts = (value, out = []) => {
    if (Array.isArray(value)) for (const entry of value) conditionTexts(entry, out);
    else if (isMap(value)) for (const [key, inner] of Object.entries(value)) {
      if (CONDITION_KEYS.has(norm(key)) && typeof inner === "string") out.push(inner);
      else conditionTexts(inner, out);
    }
    return out;
  };

  function facts(refs, library, problems = []) {
    const docs = library ? [...library.docs.values()] : [];
    const typed = (type) => docs.filter((doc) => doc.type === type);
    const nodes = refs?.graph?.nodes ?? new Map();
    const start = refs?.start ?? null;
    const reachableKey = (key) => Boolean(start) && Boolean(nodes.get(key)?.reachable);

    const game = library?.game ?? null;
    const title = game ? pick(game.meta, "title") : undefined;
    const titled = typeof title === "string" && title.trim() !== "" && title.trim() !== "Untitled game" && String(game.body ?? "").trim() !== "";

    const placeDocs = docs.filter((doc) => doc.type === "location" || doc.type === "scene" || pick(doc.meta, "entrance") !== undefined);
    const places = placeDocs.map((doc) => doc.key);
    const locations = typed("location").map((doc) => doc.key);
    const reachable = places.filter(reachableKey);
    const unreachable = places.filter((key) => !reachableKey(key));
    const deadEnds = [...nodes.values()].filter((node) => node.deadEnd && (!start || node.reachable)).map((node) => node.id);

    const entities = (kind) => refs?.entities?.(kind)?.filter((entity) => !entity.dynamic) ?? [];
    const statsChanged = entities("stat").filter((s) => used(s, "adds") || used(s, "sets")).map((s) => s.name);
    const statsNever = typed("stat").map((d) => d.key).filter((key) => !statsChanged.includes(key));
    const itemsGiven = entities("item").filter((i) => used(i, "gives")).map((i) => i.name);
    const itemsNever = typed("item").map((d) => d.key).filter((key) => !itemsGiven.includes(key));
    const loreTaught = entities("lore").filter((l) => used(l, "teaches") || used(l, "links")).map((l) => l.name);
    const loreNever = typed("lore").map((d) => d.key).filter((key) => !loreTaught.includes(key));
    const flagsSet = entities("flag").filter((f) => used(f, "sets")).map((f) => f.name);
    const flagsChecked = entities("flag").filter((f) => used(f, "checks")).map((f) => f.name);
    const unlocks = entities("unlock").filter((u) => used(u, "unlocks")).map((u) => u.name);
    const draws = entities("bag").filter((b) => used(b, "draws")).map((b) => b.name);

    /* Endings: an "end" effect, and whether the player can get to it. */
    const endings = [];
    for (const doc of docs) {
      Engine.walk(doc, { effect: ({ verb, trail }) => { if (norm(verb) === "end") endings.push({ doc: doc.key, trail }); } });
    }
    const endingReachable = ({ doc: key }) => {
      const doc = library.docs.get(key);
      if (!doc) return false;
      if (key === Engine.START_FILE) return true;
      if (doc.type === "stat") return statsChanged.includes(key);
      if (doc.type === "item") return itemsGiven.includes(key);
      return reachableKey(key);
    };
    const reachableEndings = endings.filter(endingReachable);

    /* A scene with at least two actions that do different things (quest 6). */
    const scenesWithChoice = typed("scene").filter((doc) => {
      const signatures = listOf(pick(doc.meta, "actions")).filter(isMap).map((action) => signature(pick(action, "do")));
      return new Set(signatures).size >= 2 && signatures.some(Boolean);
    }).map((doc) => doc.key);

    /* A lock the player can open: every check names something the game makes possible (quest 7). */
    const obtainable = (check) => {
      if (check.not) return true;
      switch (check.kind) {
        case "carrying": { const key = library.find(check.item, null)?.key; return Boolean(key && itemsGiven.includes(key)); }
        case "flag": return flagsSet.includes(norm(check.name));
        case "knows": { const key = library.find(check.lore, null)?.key; return Boolean(key && loreTaught.includes(key)); }
        case "visited": { const key = library.find(check.place, null)?.key; return Boolean(key && reachableKey(key)); }
        case "compare": {
          const termsOf = Editor.workshop.pins?.helpers?.termsOf ?? ((side) => [{ sign: 1, v: side }]);
          const stats = [check.left, check.right].flatMap((side) => termsOf(side) ?? []).filter((term) => term.v.t === "stat");
          if (!stats.length) return true;
          return stats.some((term) => { const key = library.find(term.v.name, null)?.key; return Boolean(key && statsChanged.includes(key)); });
        }
        default: return true;
      }
    };
    const meetable = (text) => {
      const tree = Editor.condition?.read(text);
      if (!tree || tree.t !== "group" || tree.not || !tree.items.length || !tree.items.every((item) => item.t === "check")) return false;
      if (tree.items.length === 1 || tree.join === "and") return tree.items.every(obtainable);
      if (tree.join === "or") return tree.items.some(obtainable);
      return true; /* xor, nand, nor: met when some checks are not true, which the files can always allow */
    };
    const lockedPlaces = typed("location").filter((doc) => typeof pick(doc.meta, "access") === "string").map((doc) => doc.key);
    const meetableLocks = lockedPlaces.filter((key) => meetable(pick(library.docs.get(key).meta, "access")));
    const secretPlaces = typed("location").filter((doc) => pick(doc.meta, "hidden") !== undefined).map((doc) => doc.key);

    const branches = docs.filter((doc) => effectLists(doc.meta).some(hasBranch)).map((doc) => doc.key);
    const dice = docs.filter((doc) => effectLists(doc.meta).some(hasDice)).map((doc) => doc.key);
    /* Branches that roll dice ("only if Nerve + 5 < 1d12 - 1, then … otherwise …"), inside a list of results: the only
       conditions the engine checks once, when they happen. Dice in an action's "if", a lock or a hidden place are a
       problem the checker reports, so they do not count. */
    const rolls = docs.filter((doc) => effectLists(doc.meta).some((list) => conditionTexts(list).some((text) => DICE.test(text)))).map((doc) => doc.key);
    /* Totals for the milestone badges. */
    const actionCount = docs.reduce((sum, doc) => sum + listOf(pick(doc.meta, "actions")).filter(isMap).length, 0);
    const decisionCount = docs.reduce((sum, doc) => sum + effectLists(doc.meta).reduce((n, list) => n + branchCount(list), 0), 0);
    const wordCount = docs.reduce((sum, doc) => sum + (String(doc.body ?? "").match(WORD)?.length ?? 0), 0);
    const joined = (refs?.graph?.links ?? []).filter((link) => ["both", "oneway", "joined"].includes(link.kind) && !link.dynamic);

    /* ---------- tags, pulls and values (spec 006) ---------- */
    const S = Editor.workshop.stored;
    const tags = {};
    for (const doc of docs) for (const tag of doc.tags ?? []) (tags[tag] ??= []).push(doc.key);
    const pulls = [];
    for (const doc of docs) {
      const skip = S.reserved(doc.path, doc);
      for (const [name, value] of Object.entries(doc.meta)) {
        const pull = skip.has(norm(name)) ? null : S.read(value);
        if (pull) pulls.push({ name, key: doc.key, path: doc.path, isGame: doc.key === Engine.START_FILE, pull, tags: pull.tags.map(norm) });
      }
    }
    /* Where a stored name is read: {{name}} or {{name.value}} in any text or value, or name.value in a check. */
    const rawOf = (doc) => `${JSON.stringify(doc.meta)}\n${doc.body ?? ""}`;
    const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pullUses = pulls.filter((p) => docs.some((doc) => {
      const own = doc.key === p.key;
      if (!p.isGame && !own) return new RegExp(`\\{\\{\\s*${escape(p.key.split("/").pop())}\\.${escape(p.name)}\\b`, "i").test(rawOf(doc));
      const text = own ? rawOf({ ...doc, meta: Object.fromEntries(Object.entries(doc.meta).filter(([k]) => k !== p.name)) }) : rawOf(doc);
      return new RegExp(`\\{\\{\\s*${escape(p.name)}\\s*(\\}\\}|\\.)|(^|[^\\w.-])${escape(p.name)}\\.[\\w-]+`, "i").test(text);
    })).map((p) => p.name);
    /* A card's own value read by its own checks or results. */
    const valuesRead = docs.filter((doc) => {
      const values = Object.keys(S.ownValues(doc.path, doc));
      if (!values.length) return false;
      const rest = JSON.stringify(Object.fromEntries(Object.entries(doc.meta).filter(([k]) => !values.includes(k))));
      return values.some((name) => new RegExp(`(^|[^\\w.-])${escape(name)}([^\\w-]|$)`).test(rest.replace(/"[^"]*":/g, ":")));
    }).map((doc) => doc.key);
    /* A name blank that reads a pulled name no pull gives any more (spec 006 FR-012): counted with the problems. */
    const knownNames = new Set([...pulls.filter((p) => p.isGame).map((p) => norm(p.name)), ...Object.keys(library?.docs.get(Engine.START_FILE)?.meta ?? {}).map(norm),
      ...(refs?.entities?.("value") ?? []).map((entity) => norm(entity.name))]);
    const unknownRefs = [];
    for (const doc of docs) {
      const own = new Set([...pulls.filter((p) => p.key === doc.key).map((p) => norm(p.name)), ...Object.keys(S.ownValues(doc.path, doc)).map(norm)]);
      const visit = (value) => {
        if (typeof value === "string") {
          const match = /^\{\{\s*([\w-]+)(?:\.([\w-]+))?\s*\}\}$/.exec(value.trim());
          if (!match) return;
          const [, first, second] = match;
          const card = second && library?.find(first, doc.key);
          const fine = knownNames.has(norm(first)) || own.has(norm(first)) || (card && pulls.some((p) => p.key === card.key && norm(p.name) === norm(second))) || (!second && library?.find(first, doc.key));
          if (!fine) unknownRefs.push({ message: `"${value.trim()}" is not stored by any pull any more.`, where: doc.path });
        } else if (Array.isArray(value)) value.forEach(visit);
        else if (isMap(value)) Object.values(value).forEach(visit);
      };
      for (const [key, value] of Object.entries(doc.meta)) if (Engine.schema.isEffects(key) || norm(key) === "actions") visit(value);
    }
    const allProblems = [...problems, ...unknownRefs];

    /* ---------- weighted tables (spec 007) ---------- */
    const tableDocs = typed("table");
    const tables = tableDocs.map((doc) => doc.key);
    /* A table with at least two rows that weigh differently: some things are rarer than others. */
    const weightedTables = tableDocs.filter((doc) => new Set(Engine.tableRows(doc).map((row) => row.weight)).size >= 2).map((doc) => doc.key);
    /* A table something takes from: a pull's source, or any draw command naming it. */
    const tableUses = tableDocs.filter((table) => pulls.some((p) => p.pull.source && library?.find(p.pull.source, p.key)?.key === table.key)
      || docs.some((doc) => doc.key !== table.key && [...rawOf(doc).matchAll(/\/(?:drawfrom|drawuniquefrom|all)\(\s*([^,()=\s"]+)/gi)].some((m) => library?.find(m[1], doc.key)?.key === table.key)))
      .map((doc) => doc.key);

    return {
      documents: docs.length, start, titled, title: typeof title === "string" ? title : "",
      written: docs.filter((doc) => String(doc.body ?? "").trim() !== "").map((doc) => doc.key),
      places, locations, reachable, unreachable, deadEnds,
      stats: typed("stat").map((d) => d.key), statsChanged, statsNever,
      items: typed("item").map((d) => d.key), itemsGiven, itemsNever,
      lore: typed("lore").map((d) => d.key), loreTaught, loreNever,
      scenes: typed("scene").map((d) => d.key), scenesWithChoice,
      endings, reachableEndings, lockedPlaces, meetableLocks, secretPlaces,
      flagsSet, flagsChecked, unlocks, draws, dice, rolls, branches, paths: joined.length,
      actionCount, decisionCount, wordCount,
      problems: allProblems.length, problemList: allProblems,
      tags, pulls, pullUses, valuesRead, unknownRefs,
      tables, weightedTables, tableUses,
    };
  }

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.facts = facts;
})();
