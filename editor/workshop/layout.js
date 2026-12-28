/* The board, as data: one card per document, the strings between them, and where each card sits.
   Everything here is worked out from the files each time (spec FR-007): the same files give the same board, and
   nothing about it is stored. Pure functions, so the tests can check them without a page.
     model(docs, refs, library, drafts) -> { cards, strings }
     layout(cards, strings)             -> Map(id -> { band, row, col })
   Bands: "story" (rows by distance from the game card along the strings), "unreached" (places and scenes the
   strings do not reach), "drawers" (one column per kind for everything else, and the piles of bags). */
(() => {
  const { pick, toList } = Engine;

  const keyOf = (path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();
  const isGamePath = (path) => path.toLowerCase() === "game.md";

  const kindOf = (path, doc) => {
    if (isGamePath(path)) return "game";
    if (doc.error) return "page";
    if (Editor.asList?.(doc)) return "list";
    if (pick(doc.meta, "entrance") !== undefined) return "section";
    const type = String(pick(doc.meta, "type") ?? "").toLowerCase();
    return { location: "place", scene: "scene", item: "item", stat: "stat", lore: "lore", table: "table" }[type] ?? "page";
  };

  const firstParagraph = (body) => {
    const text = String(body ?? "").split(/\n\s*\n/).map((part) => part.trim()).find((part) => part && !/^#+\s/.test(part)) ?? "";
    const plain = text.replace(/[*_`>#]/g, "").replace(/\{\{[^}]*\}\}/g, "…").replace(/\s+/g, " ").trim();
    return plain.length > 80 ? `${plain.slice(0, 79).trimEnd()}…` : plain;
  };

  const titleOf = (path, doc) => {
    if (isGamePath(path)) {
      const title = pick(doc.meta, "title");
      return typeof title === "string" && title ? title : "The game";
    }
    const name = pick(doc.meta, "name");
    if (typeof name === "string" && name && !name.includes("{{") && !Engine.isCommand(name)) return name;
    const words = path.split("/").pop().replace(/\.(md|txt)$/i, "").replace(/[-_]+/g, " ");
    return words === "index" ? path.split("/").slice(-2, -1)[0] ?? words : words.charAt(0).toUpperCase() + words.slice(1);
  };

  /* A link of the index of references, as a string kind of the board. */
  const STRING_KIND = { both: "both", oneway: "oneway", entrance: "entrance", start: "start", goes: "joined", joined: "joined" };

  function model(docs, refs, library, drafts = []) {
    const cards = [];
    const byKey = new Map();
    for (const [path, doc] of docs) {
      const card = { id: path, path, key: isGamePath(path) ? Engine.START_FILE : keyOf(path), kind: kindOf(path, doc), title: titleOf(path, doc), excerpt: doc.error ? "" : firstParagraph(doc.body), marks: [] };
      if (doc.error) card.marks.push("broken");
      cards.push(card);
      byKey.set(card.key, card);
    }
    for (const draft of drafts) {
      const type = draft.type === "location" ? "place" : draft.type || "page";
      cards.push({ id: `draft:${draft.id}`, path: null, draft: draft.id, key: null, kind: type, title: draft.title || draft.name || "Unfinished", excerpt: "", marks: ["draft"] });
    }

    const strings = [];
    const seen = new Set();
    const add = (from, to, kind) => {
      if (!from || !to || from === to) return;
      const id = kind === "both" || kind === "joined" ? [from, to].sort().join("|") + kind : `${from}>${to}|${kind}`;
      if (seen.has(id)) return;
      seen.add(id);
      strings.push({ from, to, kind });
    };
    const piles = new Map();
    const pile = (bag, tags = []) => {
      const id = `bag:${bag.key}${tags.length && !bag.key.startsWith("#tags:") ? `#${tags.join(",")}` : ""}`;
      const entries = tags.length ? bag.entries.filter(({ doc }) => doc && tags.every((tag) => doc.tags.includes(tag))) : bag.entries;
      const title = bag.key.startsWith("#tags:") ? `Everything tagged ${tags.join(" and ")}` : `The ${bag.key.split("/").pop().replace(/[-_]+/g, " ")} pile${tags.length ? ` (${tags.join(", ")})` : ""}`;
      if (!piles.has(id)) piles.set(id, { id, path: null, key: null, kind: "pile", title, excerpt: `${entries.length} to draw from`, marks: [], members: entries.map((entry) => entry.doc?.key).filter(Boolean) });
      return id;
    };

    for (const link of refs?.graph?.links ?? []) {
      if (link.dynamic) continue;
      const kind = STRING_KIND[link.kind];
      const from = byKey.get(link.from)?.id;
      if (!kind || !from) continue;
      const target = refs.graph.nodes.get(link.to);
      if (target?.kind === "bag") {
        const bag = target.bag.startsWith("#tags:") ? library?.everything(target.tags) : library?.bag(target.bag, null);
        /* A draw from a table goes to the table's own card (spec 007). */
        if (bag?.table) add(from, byKey.get(bag.key)?.id, "draw");
        else if (bag) add(from, pile(bag, target.bag.startsWith("#tags:") ? target.tags : []), "draw");
        continue;
      }
      add(from, byKey.get(link.to)?.id, kind);
    }

    /* Choices: the index of references does not keep them as links. */
    for (const card of cards) {
      if (!card.path) continue;
      const doc = docs.get(card.path);
      const choices = doc && !doc.error ? pick(doc.meta, "choices") : undefined;
      if (choices === undefined) continue;
      for (const value of toList(choices)) {
        const text = String(value);
        if (text.includes("{{")) continue;
        if (Engine.isCommand(text)) {
          const match = /^\/\s*(all|drawfrom|drawuniquefrom)\s*\(\s*([^,)]+)/i.exec(text.trim());
          const bag = match && library?.bag(match[2].trim(), card.key);
          if (bag) add(card.id, pile(bag), "choices");
        } else {
          const found = library?.find(text, card.key);
          if (found) add(card.id, byKey.get(found.key)?.id, "choices");
        }
      }
    }
    /* Pulls stored in a card's header (spec 006): a string from the card to the pile it pulls from. */
    const S = Editor.workshop.stored;
    for (const card of cards) {
      if (!card.path || !S) continue;
      const doc = docs.get(card.path);
      if (!doc || doc.error) continue;
      const skip = S.reserved(card.path, doc);
      for (const [name, value] of Object.entries(doc.meta)) {
        const pull = skip.has(Engine.norm(name)) ? null : S.read(value);
        if (!pull) continue;
        const tags = pull.tags.map(Engine.norm);
        const bag = pull.source ? library?.bag(pull.source, card.key) : library?.everything(tags);
        if (bag?.table) add(card.id, byKey.get(bag.key)?.id, "draw");
        else if (bag) add(card.id, pile(bag, tags), "draw");
      }
      /* A table: a string to everything its rows can give (spec 007). */
      if (card.kind === "table") {
        const own = library?.docs.get(card.key);
        if (own) for (const entry of library.tableBag(own).entries) add(card.id, byKey.get(entry.doc.key)?.id, "draw");
      }
    }
    cards.push(...piles.values());
    return { cards, strings };
  }

  const DRAWER_ORDER = ["item", "stat", "lore", "table", "list", "page", "pile", "scene", "place", "section"];
  const PLACE_KINDS = new Set(["place", "scene", "section"]);

  function layout(cards, strings) {
    const ids = new Set(cards.map((card) => card.id));
    const near = new Map();
    const link = (a, b) => { if (!near.has(a)) near.set(a, []); near.get(a).push(b); };
    for (const { from, to, kind } of strings) {
      if (kind === "draw" || !ids.has(from) || !ids.has(to)) continue;
      link(from, to);
      link(to, from);
    }
    for (const list of near.values()) list.sort();

    const positions = new Map();
    const byId = new Map(cards.map((card) => [card.id, card]));
    const game = cards.find((card) => card.kind === "game");
    const rows = [];
    const rowOf = new Map();
    if (game) {
      rowOf.set(game.id, 0);
      rows.push([game.id]);
      for (let r = 0; r < rows.length; r++) {
        const next = [];
        for (const id of rows[r]) for (const other of near.get(id) ?? []) {
          if (rowOf.has(other)) continue;
          const card = byId.get(other);
          if (!card || card.kind === "pile" || card.draft) continue;
          rowOf.set(other, r + 1);
          next.push(other);
        }
        if (next.length) rows.push(next);
      }
      /* Within a row: below the parents, left to right (one barycentre pass); ties by path. */
      rows.forEach((row, r) => {
        const colOf = (id) => positions.get(id)?.col ?? 0;
        const weight = (id) => {
          const parents = (near.get(id) ?? []).filter((other) => rowOf.get(other) === r - 1);
          return parents.length ? parents.reduce((sum, p) => sum + colOf(p), 0) / parents.length : 0;
        };
        const ordered = r === 0 ? row : [...row].sort((a, b) => weight(a) - weight(b) || (a < b ? -1 : 1));
        ordered.forEach((id, col) => positions.set(id, { band: "story", row: r, col }));
      });
    }

    const rest = cards.filter((card) => !positions.has(card.id));
    rest.filter((card) => PLACE_KINDS.has(card.kind) && !card.draft).sort((a, b) => (a.id < b.id ? -1 : 1))
      .forEach((card, col) => positions.set(card.id, { band: "unreached", row: 0, col }));
    const drawers = rest.filter((card) => !positions.has(card.id));
    const kinds = DRAWER_ORDER.filter((kind) => drawers.some((card) => card.kind === kind));
    kinds.forEach((kind, col) => {
      drawers.filter((card) => card.kind === kind).sort((a, b) => (a.id < b.id ? -1 : 1))
        .forEach((card, row) => positions.set(card.id, { band: "drawers", row, col }));
    });
    return positions;
  }

  /* Grid units of the whole board: rows of the story, a gap, the unreached row, a gap, the drawers. */
  function place(positions) {
    let storyRows = 0, unreached = false, width = 1, drawerRows = 0;
    for (const pos of positions.values()) {
      if (pos.band === "story") storyRows = Math.max(storyRows, pos.row + 1);
      if (pos.band === "unreached") unreached = true;
      if (pos.band === "drawers") drawerRows = Math.max(drawerRows, pos.row + 1);
      width = Math.max(width, pos.col + 1);
    }
    const unreachedRow = storyRows + (storyRows ? 1 : 0);
    const drawerTop = unreachedRow + (unreached ? 2 : 0);
    const grid = new Map();
    for (const [id, pos] of positions) {
      const y = pos.band === "story" ? pos.row : pos.band === "unreached" ? unreachedRow : drawerTop + pos.row;
      grid.set(id, { x: pos.col, y, band: pos.band });
    }
    return { grid, width, height: Math.max(1, drawerTop + drawerRows), unreachedRow: unreached ? unreachedRow : null, drawerTop: drawerRows ? drawerTop : null };
  }

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.board = { model, layout, place, keyOf, kindOf, titleOf, firstParagraph };
})();
