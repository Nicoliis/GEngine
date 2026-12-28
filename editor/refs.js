/* The index of references: every flag, stat, item, lore entry, place, unlock, bag and remembered value in the game, with every
   place where a document uses it, and the map of links between places. Rebuilt from scratch after every change
   (Editor.refs.build), from Engine.walk, so it always agrees with what the checker and the engine read.
   It is derived and disposable: nothing here is ever saved. */
(() => {
  const { norm, pick, toList, schema } = Engine;
  const KIND_OF_TYPE = { stat: "stat", item: "item", lore: "lore", location: "place", scene: "place" };
  const WARN = {
    checkedNeverSet: "Checked but never set", setNeverChecked: "Set but never checked",
    noStep: "Has no step, so it is never in the run", neverGiven: "Nothing gives it",
    neverTaught: "Never taught or linked", unreachable: "Unreachable from the start",
    deadEnd: "No way onward", twin: "Another document has the same name",
  };
  const MAX_AROUND = 12;

  let index = emptyIndex();
  function emptyIndex() { return { entities: {}, byDoc: new Map(), nodes: new Map(), links: [], endings: new Set(), library: null, built: null, start: null }; }

  const plainName = (doc) => {
    const name = pick(doc.meta, "name") ?? pick(doc.meta, "title");
    if (typeof name === "string" && name && !name.includes("{{") && !Engine.isCommand(name)) return name;
    const words = doc.id.replace(/[-_]+/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  };
  const firstParagraph = (body) => body.split(/\n\s*\n/).map((part) => part.trim()).find((part) => part && !/^#+\s/.test(part)) ?? "";
  const lastWord = (trail) => [...trail].reverse().find((part) => typeof part === "string") ?? "";
  const viewOf = (trail) => {
    const first = String(trail[0] ?? "");
    if (first === "body") return "header";
    return norm(first) === "actions" || schema.isEffects(first) ? "actions" : "header";
  };
  const isPlace = (doc) => Boolean(KIND_OF_TYPE[doc.type] === "place" || pick(doc.meta, "entrance") !== undefined);
  const nodeKind = (doc) => (doc.key === Engine.START_FILE ? "game" : pick(doc.meta, "entrance") !== undefined ? "section" : doc.type || "page");

  function build(library) {
    const next = emptyIndex();
    next.library = library;
    next.built = library.hash;
    const entities = next.entities;
    const stats = new Map();
    const words = []; /* names read in conditions that are not stats: remembered values, once all are known */

    const entity = (kind, name, display, doc = null) => {
      const group = (entities[kind] ??= new Map());
      if (!group.has(name)) group.set(name, { kind, name, display, doc, description: "", facts: {}, uses: {}, warnings: [], spellings: {} });
      return group.get(name);
    };
    const docEntity = (kind, doc) => {
      const found = entity(kind, doc.key, plainName(doc), doc.key);
      found.description = firstParagraph(doc.body);
      return found;
    };

    /* Documents first, so every reference can find its entity. */
    for (const doc of library.docs.values()) {
      const kind = KIND_OF_TYPE[doc.type] ?? (isPlace(doc) ? "place" : null);
      if (kind) docEntity(kind, doc);
      if (doc.type === "stat") stats.set(norm(doc.id), doc.key);
      if (isPlace(doc) || doc.key === Engine.START_FILE)
        next.nodes.set(doc.key, { id: doc.key, kind: nodeKind(doc), display: doc.key === Engine.START_FILE ? "Start of the game" : plainName(doc), doc: doc.key });
    }

    const use = (kind, name, how, at, extra = {}) => {
      const dynamic = typeof name === "string" && name.includes("{{");
      const target = entities[kind]?.get(name) ?? entity(kind, name, extra.display ?? name);
      if (dynamic) target.dynamic = true;
      const reference = { kind, name, use: how, at, dynamic, expression: dynamic ? name : undefined };
      (target.uses[how] ??= []).push(reference);
      if (!next.byDoc.has(at.path)) next.byDoc.set(at.path, []);
      next.byDoc.get(at.path).push(reference);
      return reference;
    };
    const spelled = (kind, written, at, how) => {
      const name = norm(written);
      const found = entity(kind, name, written);
      found.spellings[written] = (found.spellings[written] ?? 0) + 1;
      use(kind, name, how, at);
    };

    const addLink = (link) => {
      if (link.kind === "both" || link.kind === "joined") {
        const same = next.links.find((l) => l.kind === link.kind && ((l.from === link.from && l.to === link.to) || (l.from === link.to && l.to === link.from)));
        if (same) return;
      }
      next.links.push(link);
    };
    const bagNode = (bag, tags) => {
      const id = `bag:${bag.key}${tags.length ? "#" + tags.join(",") : ""}`;
      if (!next.nodes.has(id)) {
        const members = bag.entries.filter(({ doc }) => doc && tags.every((tag) => doc.tags.includes(tag))).map(({ doc }) => doc.key);
        const display = bag.key.startsWith("#tags:") ? `Everything tagged ${tags.join(", ")}` : tags.length ? `${bag.key} (${tags.join(", ")})` : bag.key;
        next.nodes.set(id, { id, kind: "bag", display, bag: bag.key, tags, members });
      }
      return id;
    };
    const dynamicNode = (text) => {
      const id = `dynamic:${text}`;
      if (!next.nodes.has(id)) next.nodes.set(id, { id, kind: "dynamic", display: text });
      return id;
    };

    for (const doc of library.docs.values()) {
      /* Where a use is: its action's label, or the list of steps it is in, or the prose. */
      const placeOf = (trail, action) => {
        if (action?.label) return action.label;
        const first = String(trail[0] ?? "");
        if (first === "body") return "in the prose";
        return schema.isEffects(first) ? Editor.schema.label(doc.key === Engine.START_FILE ? "game" : doc.type, first) : "";
      };
      const at = (trail, action) => ({ path: doc.path, key: doc.key, trail, view: viewOf(trail), label: placeOf(trail, action) });
      const find = (name) => library.find(name, doc.key)?.key ?? null;
      const linkLabel = (trail, action) => action?.label || Editor.schema.label(doc.key === Engine.START_FILE ? "game" : doc.type, String(trail[0] ?? ""));
      const conditionOf = (action) => (action ? pick(doc.meta.actions?.[action.index], "if") : undefined);
      const LINK_KINDS = { adjacent: "both", exits: "oneway", entrance: "entrance", start: "start", go: "goes" };

      const ownKind = KIND_OF_TYPE[doc.type] ?? (isPlace(doc) ? "place" : null);
      if (ownKind) use(ownKind, doc.key, "defines", at([]));

      const scanTree = (tree, trail, action) => {
        const visit = (node) => {
          if (!node || typeof node !== "object") return;
          if (node.t === "names") {
            const kind = schema.CONDITION_FUNCTIONS[node.name];
            const arg = node.args[0] ?? "";
            if (kind === "flag") spelled("flag", arg, at(trail, action), "checks");
            else if (kind === "unlock") spelled("unlock", arg, at(trail, action), "checks");
            else if (kind && kind !== "any") { const key = find(arg); if (key) use(kind, key, "checks", at(trail, action)); }
          } else if (node.t === "word") {
            const stat = stats.get(norm(node.word.split(".")[0]));
            if (stat) use("stat", stat, "checks", at(trail, action));
            else words.push({ name: node.word.split(".")[0], at: at(trail, action) });
          }
          for (const part of [node.of, node.left, node.right, ...(node.args && node.t === "call" ? node.args : [])]) visit(part);
        };
        visit(tree);
      };

      Engine.walk(doc, {
        condition: ({ tree, trail, action }) => scanTree(tree, trail, action),
        proseCode: ({ tree, trail }) => scanTree(tree, trail, null),
        proseLink: ({ text, trail }) => { const key = find(text); if (key && library.docs.get(key).type === "lore") use("lore", key, "links", at(trail, null)); },
        effect: ({ verb, value, trail, action }) => {
          if (verb === "end") next.endings.add(doc.key);
          if (verb === "let" && value && typeof value === "object" && !Array.isArray(value))
            for (const name of Object.keys(value)) use("value", name, "keeps", at([...trail, name], action));
          if (verb === "flag" || verb === "unflag")
            toList(value).forEach((name) => spelled("flag", String(name), at(trail, action), verb === "flag" ? "sets" : "clears"));
          else if (verb === "unlock") toList(value).forEach((name) => spelled("unlock", String(name), at(trail, action), "unlocks"));
          else if ((verb === "stats" || verb === "set") && value && typeof value === "object" && !Array.isArray(value))
            for (const name of Object.keys(value)) {
              const stat = stats.get(norm(name));
              if (stat) use("stat", stat, verb === "stats" ? "adds" : "sets", at([...trail, name], action));
            }
          else if (verb === "connect") {
            const [a, b] = toList(value).map((name) => (typeof name === "string" && !name.includes("{{") ? find(name) : null));
            if (a && b) addLink({ from: a, to: b, kind: "joined", label: linkLabel(trail, action), condition: conditionOf(action), at: at(trail, action) });
          }
        },
        name: ({ text, link, trail, action }) => {
          const context = link === "doc" ? norm(lastWord(trail)) : norm(link ?? "");
          const where = at(trail, action);
          const effect = { gain: ["item", "gives"], lose: ["item", "takes"], learn: ["lore", "teaches"], go: ["place", "leads"], open: ["place", "opens"], close: ["place", "closes"], connect: ["place", "leads"] }[context];
          const linkKind = LINK_KINDS[context] ?? { both: "both", oneway: "oneway", entrance: "entrance", start: "start" }[context];
          if (text.includes("{{")) {
            if (effect) use(effect[0], text, effect[1], where);
            if (linkKind) addLink({ from: doc.key, to: dynamicNode(text), kind: linkKind, label: linkLabel(trail, action), condition: conditionOf(action), dynamic: true, at: where });
            return;
          }
          const key = find(text);
          if (!key) return;
          if (effect) use(effect[0], key, effect[1], where);
          else if (linkKind) use("place", key, "leads", where);
          if (linkKind && library.docs.has(key)) {
            const label = linkKind === "goes" ? linkLabel(trail, action) : "";
            addLink({ from: doc.key, to: key, kind: linkKind, label, condition: conditionOf(action), at: where });
          }
        },
        command: ({ name, args, trail, action }) => {
          if (!["drawfrom", "drawuniquefrom", "all"].includes(name)) return;
          const [target = "", ...rest] = args;
          if (target.includes("{{") || Engine.isCommand(target)) return;
          /* A first argument that is a tag draws from the whole game (spec 006). */
          const wholeGame = /^tag\s*=/i.test(target);
          const tags = (wholeGame ? args : rest).filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => norm(arg.split("=")[1])).sort();
          const bag = wholeGame ? library.everything(tags) : library.bag(target, doc.key);
          if (!bag) return;
          const bagEntity = entity("bag", bag.key, bag.key);
          bagEntity.facts.members = bag.entries.length;
          use("bag", bag.key, "draws", at(trail, action));
          const context = norm(lastWord(trail));
          const linkKind = LINK_KINDS[context];
          if (linkKind) addLink({ from: doc.key, to: bagNode(bag, tags), kind: linkKind, label: linkKind === "goes" ? linkLabel(trail, action) : "", condition: conditionOf(action), at: at(trail, action) });
        },
      });

      /* A scene's choice kept under a name (as: origin) */
      const kept = pick(doc.meta, "as");
      if (typeof kept === "string" && kept.trim()) use("value", kept.trim(), "keeps", at(["as"], null));

      /* passive: { nerve: 1 } is read by the run, not by the walk */
      const passive = pick(doc.meta, "passive");
      if (passive && typeof passive === "object")
        for (const name of Object.keys(passive)) {
          const stat = stats.get(norm(name));
          if (stat) use("stat", stat, "passive", at(["passive", name], null));
        }
    }

    /* Remembered values checked in conditions (origin = smith, origin.home = ...) */
    for (const word of words) if (entities.value?.has(word.name)) use("value", word.name, "checks", word.at);

    /* Flags and unlocks are shown as most often written. */
    for (const kind of ["flag", "unlock"])
      for (const found of entities[kind]?.values() ?? []) {
        const [best] = Object.entries(found.spellings).sort((a, b) => b[1] - a[1]);
        if (best) found.display = best[0];
      }

    reach(next, library);
    describe(next, library);
    return next;
  }

  /* Which places can be reached from the start, and which have no way onward. */
  function reach(next, library) {
    const start = next.links.find((link) => link.from === Engine.START_FILE && link.kind === "start")?.to;
    const out = new Map();
    const add = (from, to) => { if (!out.has(from)) out.set(from, []); out.get(from).push(to); };
    for (const link of next.links) {
      add(link.from, link.to);
      if (link.kind === "both" || link.kind === "joined") add(link.to, link.from);
    }
    for (const node of next.nodes.values()) if (node.kind === "bag") for (const member of node.members) add(node.id, member);
    const seen = new Set();
    const queue = start ? [start] : [];
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...(out.get(id) ?? []));
    }
    for (const node of next.nodes.values()) {
      node.reachable = !start || seen.has(node.id);
      const doc = library.docs.get(node.id);
      node.deadEnd = Boolean(doc && doc.type === "location" && !next.endings.has(doc.key) && !(out.get(node.id) ?? []).length);
    }
    next.start = start ?? null;
  }

  /* Facts and warnings for each entity. */
  function describe(next, library) {
    const count = (found, how) => found.uses[how]?.filter((ref) => !ref.dynamic).length ?? 0;
    for (const [kind, group] of Object.entries(next.entities))
      for (const found of group.values()) {
        const doc = found.doc ? library.docs.get(found.doc) : null;
        if (doc && (library.byId.get(doc.id) ?? []).length > 1) found.warnings.push(WARN.twin);
        if (kind === "flag") {
          const sets = count(found, "sets"), checks = count(found, "checks");
          if (checks && !sets) found.warnings.push(WARN.checkedNeverSet);
          if (sets && !checks) found.warnings.push(WARN.setNeverChecked);
        } else if (kind === "stat" && doc) {
          const value = (key, fallback) => pick(doc.meta, key) ?? fallback;
          const max = value("max", "none");
          found.facts = { start: value("start", 0), min: value("min", 0), max, display: value("display", max === "none" ? "number" : "bar"), inRun: doc.step !== null };
          if (doc.step === null) found.warnings.push(WARN.noStep);
        } else if (kind === "item" && doc) {
          found.facts = { kind: pick(doc.meta, "kind") ?? "tool", useLabel: pick(doc.meta, "use-label") ?? "", passive: pick(doc.meta, "passive") ?? null };
          if (!count(found, "gives")) found.warnings.push(WARN.neverGiven);
        } else if (kind === "lore" && doc) {
          if (!count(found, "teaches") && !count(found, "links")) found.warnings.push(WARN.neverTaught);
        } else if (kind === "place" && doc) {
          const node = next.nodes.get(doc.key);
          found.facts = { type: node?.kind ?? doc.type, reachable: node?.reachable ?? true, deadEnd: node?.deadEnd ?? false };
          if (node && !node.reachable) found.warnings.push(WARN.unreachable);
          if (node?.deadEnd) found.warnings.push(WARN.deadEnd);
        }
      }
  }

  /* The links around one node, for the map. Bags in "expanded" also show their members. */
  function around(id, expanded = new Set()) {
    const links = index.links.filter((link) => link.from === id || link.to === id).map((link) => ({ ...link, conditions: conditionsOf(link) }));
    for (const link of [...links]) {
      const bag = index.nodes.get(link.to);
      if (bag?.kind === "bag" && expanded.has(bag.id))
        for (const member of bag.members) links.push({ from: bag.id, to: member, kind: "possible", possible: true, label: "", conditions: [] });
    }
    const ids = [...new Set(links.flatMap((link) => [link.from, link.to]))].filter((other) => other !== id);
    let shown = ids, more = null;
    if (ids.length > MAX_AROUND) {
      shown = ids.slice(0, MAX_AROUND);
      const hidden = ids.slice(MAX_AROUND);
      more = { id: `more:${id}`, kind: "more", display: `+${hidden.length} more`, hidden };
    }
    const keep = new Set([id, ...shown]);
    const nodes = [...keep].map((key) => index.nodes.get(key) ?? { id: key, kind: "page", display: key }).concat(more ? [more] : []);
    return { centre: id, nodes, links: links.filter((link) => keep.has(link.from) && keep.has(link.to)), more };
  }

  /* A link can depend on the action's own condition and on the destination's access or hidden. */
  function conditionsOf(link) {
    const list = [];
    if (link.condition) list.push({ kind: "if", text: String(link.condition) });
    const doc = index.library?.docs.get(link.to);
    if (doc) {
      const access = pick(doc.meta, "access"), hidden = pick(doc.meta, "hidden");
      if (typeof access === "string" && access) list.push({ kind: "access", text: access });
      if (typeof hidden === "string" && hidden) list.push({ kind: "hidden", text: hidden });
    }
    return list;
  }

  Editor.refs = {
    build: (library) => { index = build(library); return Editor.refs; },
    get built() { return index.built; },
    get start() { return index.start; },
    /* Every entity of a kind, by display name. Names decided during play have dynamic: true. */
    entities: (kind) => [...(index.entities[kind]?.values() ?? [])].sort((a, b) => a.display.localeCompare(b.display)),
    entity: (kind, name) => {
      const group = index.entities[kind];
      if (!group) return null;
      if (group.has(name)) return group.get(name);
      if (kind === "flag" || kind === "unlock") return group.get(norm(name)) ?? null;
      const key = index.library?.find(String(name), null)?.key;
      return (key && group.get(key)) ?? null;
    },
    usesIn: (path) => index.byDoc.get(path) ?? [],
    /* The view that edits this spot of a header: ["actions", ...] and on-* lists are in Actions. */
    viewOf,
    /* The file of a document key, for opening it. */
    pathOf: (key) => index.library?.docs.get(key)?.path ?? null,
    /* A folder or file to draw from, as the engine finds it from document "from". */
    bag: (name, from) => index.library?.bag(name, from) ?? null,
    graph: {
      get nodes() { return index.nodes; },
      get links() { return index.links; },
      around,
    },
    WARNINGS: WARN,
  };
})();
