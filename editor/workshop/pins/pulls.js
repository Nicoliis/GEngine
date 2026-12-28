/* Pins for tags, pulls and a card's own values (spec 006, contracts/workshop-pins.md).
     tags     Tags: [night ✕] [forest ✕] [+ tag]                          the card's tags: key
     pull     Pull [one, never twice] of [elements tagged foe], store into [foe] · "3 can be pulled"
     values   Values: [price] is [4] ✕ · [+ value]                        the card's own fields
   A pull is one header value under its name (/drawuniquefrom(tag=foe)), read and written by Editor.workshop.stored;
   anything the pin cannot express stays an Advanced pin, unchanged. */
(() => {
  const { pick, norm, toList } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, write } = helpers;
  const S = () => Editor.workshop.stored;
  const app = () => Editor.app;
  /* After a change that changes the pin's own shape, the card is drawn again (in the tests there is no card). */
  const redraw = () => queueMicrotask(() => Editor.workshop.redrawCard?.());
  const isGameCtx = (ctx, doc) => (ctx?.path ? app()?.isGame?.(ctx.path) : pick(doc.meta, "title") !== undefined && pick(doc.meta, "type") === undefined);

  /* A header rebuilt with one key renamed in its place, every other key as it was. */
  const renameKey = (meta, from, to, value) => {
    const entries = Object.entries(meta).map(([key, v]) => (key === from ? [to, value] : [key, v]));
    for (const key of Object.keys(meta)) delete meta[key];
    for (const [key, v] of entries) meta[key] = v;
  };

  /* ---------- tags ---------- */

  /* Every tag of the game, as most often spelled, with the cards that carry it. */
  const gameTags = () => {
    const out = new Map();
    for (const [path, doc] of app()?.documents() ?? []) {
      if (doc.error || app().isGame(path)) continue;
      const raw = pick(doc.meta, "tags");
      if (raw === undefined || (typeof raw === "string" && (Engine.isCommand(raw.trim()) || raw.includes("{{")))) continue;
      for (const word of toList(raw).map((tag) => String(tag).trim()).filter(Boolean)) {
        const entry = out.get(norm(word)) ?? { spellings: new Map(), cards: [] };
        entry.spellings.set(word, (entry.spellings.get(word) ?? 0) + 1);
        entry.cards.push(app().titleOfDoc(path, doc));
        out.set(norm(word), entry);
      }
    }
    return [...out].map(([key, entry]) => ({ key, word: [...entry.spellings].sort((a, b) => b[1] - a[1])[0][0], cards: entry.cards }))
      .sort((a, b) => b.cards.length - a.cards.length || a.word.localeCompare(b.word));
  };
  const pickTag = (title = "Choose a tag") => Editor.workshop.pick({
    kind: "tag", word: "tag", title,
    items: gameTags().map((tag) => ({ name: tag.key, display: `${tag.word} (${tag.cards.length})`, write: tag.word, uses: tag.cards.map((card) => `On ${card}`) })),
    create: (text) => ({ name: text.trim().replace(/\s+/g, "-") }),
  });

  const tagsOf = (doc) => {
    const raw = pick(doc.meta, "tags");
    if (raw === undefined) return { tags: [], form: "text", ok: true };
    if (typeof raw === "string" && (Engine.isCommand(raw.trim()) || raw.includes("{{"))) return { ok: false };
    if (!Array.isArray(raw) && typeof raw !== "string") return { ok: false };
    return { tags: toList(raw).map((tag) => String(tag).trim()).filter(Boolean), form: Array.isArray(raw) ? "list" : "text", ok: true };
  };
  const tagsInstance = (doc, ctx, present) => {
    const { tags, form } = tagsOf(doc);
    const save = (next) => { write(ctx, () => {
      const key = keyOf(doc.meta, "tags");
      if (!next.length) delete doc.meta[key];
      else doc.meta[key] = form === "list" ? next : next.join(", ");
    }); redraw(); };
    return {
      claims: present ? [{ key: "tags" }] : [],
      parts: [
        { text: "Tags:" },
        {
          blank: "tags", tags,
          add: async () => {
            const result = await pickTag();
            const word = result?.name;
            if (!word || tags.some((tag) => norm(tag) === norm(word))) return false;
            save([...tags, word]);
            return true;
          },
          remove: (i) => save(tags.filter((_, j) => j !== i)),
        },
      ],
      remove: present ? () => write(ctx, () => delete doc.meta[keyOf(doc.meta, "tags")]) : null,
    };
  };

  register({
    id: "tags", fits: ["place", "scene", "item", "stat", "lore", "page", "section", "list"], tool: "tags-pulls", label: "Tags", single: true,
    explain: "Words on a card, so a pull can find every card that carries them.",
    find: (doc, ctx) => (pick(doc.meta, "tags") !== undefined && tagsOf(doc).ok ? [tagsInstance(doc, ctx, true)] : []),
    draft: (doc, ctx) => tagsInstance(doc, ctx, false),
  });

  /* ---------- pull from… ---------- */

  const HOW = [
    { value: "one", label: "one", explain: "It may come out again later" }, { value: "unique", label: "one, never twice", explain: "Not again in the same run" },
    { value: "some", label: "some", explain: "A number of them, maybe the same twice" }, { value: "some-unique", label: "some, never twice", explain: "A number of different ones" },
    { value: "all", label: "all", explain: "Every one of them, as a list" },
  ];
  const several = (how) => how === "some" || how === "some-unique";

  /* What the pin says under the sentence: how many can be pulled, or what is wrong, in plain words. */
  const status = (name, pull, ctx, doc) => {
    const notes = [];
    const library = app()?.library?.();
    if (!name) notes.push("Give it a name to store it into.");
    else {
      const taken = (() => {
        if (S().reserved(ctx?.path ?? "", doc).has(norm(name))) return "a word the engine gives a meaning to";
        const stat = library?.find(name, null);
        if (stat?.type === "stat") return "already a stat";
        if (stat) return "already a document";
        const game = app()?.documents()?.get("game.md");
        if (game && !isGameCtx(ctx, doc) && pick(game.meta, name) !== undefined) return "already a value of the game card";
        const others = S().list().filter((stored) => norm(stored.name) === norm(name) && !(stored.path === ctx?.path));
        if (others.some((stored) => stored.isGame || isGameCtx(ctx, doc))) return "already stored by another pull";
        return null;
      })();
      if (taken) notes.push(`"${name}" is ${taken}: try "${name}-2".`);
    }
    if (!pull.source && !pull.tags.length) notes.push("Choose where it pulls from.");
    else {
      const { entries } = S().candidates(pull, ctx?.path ? Editor.workshop.board.keyOf(ctx.path) : null, library);
      const tagWords = pull.tags.join(" and ");
      if (!entries.length) notes.push(pull.tags.length ? `Nothing is tagged ${tagWords}${pull.source ? ` in ${pull.source}` : ""} yet.` : `There is nothing in ${pull.source} to pull.`);
      else if (several(pull.how) && entries.length < pull.count) notes.push(`Only ${entries.length} can be pulled, fewer than ${pull.count}.`);
      else notes.push(`${entries.length} can be pulled.`);
      if (pull.source && library?.find(pull.source, ctx?.path ? Editor.workshop.board.keyOf(ctx.path) : null)?.type === "table") notes.push("The weights apply.");
    }
    return notes.join(" ");
  };

  const pullParts = (state, ctx, doc, save) => {
    const update = (patch) => save({ ...state, ...patch });
    return [
      { text: "Pull" },
      { blank: "word", label: "How many it pulls", options: HOW, value: state.how, set: (how) => update({ how, count: several(how) ? state.count ?? 2 : null }) },
      ...(several(state.how) ? [{ blank: "number", value: state.count ?? 2, set: (n) => update({ count: Number.isInteger(n) && n >= 2 ? n : 2 }) }] : []),
      { text: "of" },
      { blank: "source", pull: state, set: (source) => update(source), path: ctx?.path ?? null },
      { text: ", store into" },
      { blank: "text", value: state.name, placeholder: "a name", set: (name) => update({ name: name.trim().replace(/\s+/g, "-") }) },
      { note: true, text: status(state.name, state, ctx, doc) },
    ];
  };

  register({
    id: "pull", fits: ["game", "place", "scene", "item", "stat", "lore", "page", "section", "list"], tool: "tags-pulls", label: "Pull from…",
    explain: "Pull one or more cards (or a line of a list) into a name, different each run: from cards with a tag, a folder or a list.",
    find: (doc, ctx) => {
      const skip = S().reserved(ctx?.path ?? "", doc);
      const out = [];
      for (const [key, value] of Object.entries(doc.meta)) {
        if (skip.has(norm(key))) continue;
        const pull = S().read(value);
        if (!pull) continue;
        const state = { ...pull, name: key };
        out.push({
          claims: [{ key }],
          parts: pullParts(state, ctx, doc, (next) => write(ctx, () => {
            const text = S().same(S().read(value), { how: next.how, count: next.count, source: next.source, tags: next.tags }) ? value : S().write(next);
            if (!text) return;
            if (next.name && next.name !== key && !(next.name in doc.meta)) renameKey(doc.meta, key, next.name, text);
            else doc.meta[key] = text;
          }) ?? redraw()),
          remove: () => write(ctx, () => delete doc.meta[key]),
        });
      }
      return out;
    },
    /* A new pull lives on the card until it has a name and a source; then it is written. */
    draft: (doc, ctx) => {
      const state = { how: "unique", count: null, source: null, tags: [], name: "" };
      const instance = { claims: [], parts: [] };
      const save = (next) => {
        Object.assign(state, next);
        if (state.name && (state.source || state.tags.length) && !(state.name in doc.meta)) write(ctx, () => { doc.meta[state.name] = S().write(state); });
        instance.parts = pullParts(state, ctx, doc, save);
        redraw();
      };
      instance.parts = pullParts(state, ctx, doc, save);
      return instance;
    },
  });

  /* ---------- values of the card ---------- */

  const valuesInstance = (doc, ctx, present) => {
    const values = S().ownValues(ctx?.path ?? "", doc);
    const refuse = (name) => {
      if (!name) return "Give the value a name.";
      if (S().reserved(ctx?.path ?? "", doc).has(norm(name))) return `"${name}" is a word the engine gives a meaning to: choose another name.`;
      if (Object.keys(doc.meta).some((key) => norm(key) === norm(name))) return `This card already has "${name}".`;
      return null;
    };
    return {
      claims: Object.keys(values).map((key) => ({ key })),
      parts: [
        { text: "Values:" },
        {
          blank: "values", rows: Object.entries(values),
          add: async () => {
            const result = await Editor.workshop.pick({ kind: "value-name", word: "value", title: "Name of the value", items: valueNames(ctx, doc), create: (text) => ({ name: text.trim().toLowerCase().replace(/\s+/g, "-") }) });
            const name = result?.name;
            if (!name) return null;
            const problem = refuse(name);
            if (problem) return problem;
            write(ctx, () => { doc.meta[name] = 0; });
            redraw();
            return null;
          },
          set: (key, text) => write(ctx, () => {
            const trimmed = String(text).trim();
            doc.meta[key] = /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : trimmed;
          }),
          remove: (key) => { write(ctx, () => delete doc.meta[key]); redraw(); },
        },
      ],
      remove: present ? () => write(ctx, () => { for (const key of Object.keys(values)) delete doc.meta[key]; }) : null,
    };
  };
  /* Value names used by cards of the same kind, the most used first. */
  const valueNames = (ctx, doc) => {
    const kind = ctx?.path ? Editor.workshop.board.kindOf(ctx.path, doc) : null;
    const counts = new Map();
    for (const [path, other] of app()?.documents() ?? []) {
      if (other.error || other === doc || (kind && Editor.workshop.board.kindOf(path, other) !== kind)) continue;
      for (const name of Object.keys(S().ownValues(path, other))) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .filter(([name]) => !Object.keys(doc.meta).some((key) => norm(key) === norm(name)))
      .map(([name, n]) => ({ name, display: `${name} (${n})`, write: name, uses: [`On ${n} other card${n === 1 ? "" : "s"} of this kind`] }));
  };

  register({
    id: "values", fits: ["place", "scene", "item", "stat", "lore", "page", "section"], tool: "values", label: "Values", single: true,
    explain: "Numbers and words this card carries, such as a price: its own checks and results can read them, and so can whoever pulls it.",
    find: (doc, ctx) => (Object.keys(S().ownValues(ctx?.path ?? "", doc)).length ? [valuesInstance(doc, ctx, true)] : []),
    draft: (doc, ctx) => valuesInstance(doc, ctx, false),
  });

  Editor.workshop.pulls = { gameTags, pickTag, HOW };
})();
