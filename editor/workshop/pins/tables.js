/* The Rows pin of a table (spec 007): one row per entry — an element, a tag, another table, or nothing — with its weight
   typed in a box and its chance beside it. Rows are written as maps (pick | tag | table | nothing: true, weight). */
(() => {
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, write } = helpers;
  const T = () => Editor.workshop.tables;
  const redraw = () => queueMicrotask(() => Editor.workshop.redrawCard?.());
  /* A row's name as the card shows it (without the card, as in the tests: its last part). */
  const shownName = (kind, name) => Editor.workshop.card?.display(kind, name) || String(name).split("/").pop();

  const toMap = (row) => {
    const out = {};
    for (const form of ["pick", "tag", "table"]) if (row[form] !== undefined) out[form] = row[form];
    if (row.nothing) out.nothing = true;
    out.weight = row.weight;
    return out;
  };
  /* Every element of the game but the game card and tables, for an element row. */
  const elements = (doc) => {
    const docs = Editor.app?.documents() ?? new Map();
    const library = Editor.app?.library?.();
    return [...docs].filter(([path, other]) => !other.error && !Editor.app.isGame(path) && other !== doc && Editor.workshop.board.kindOf(path, other) !== "table")
      .map(([path, other]) => {
        const key = Editor.workshop.board.keyOf(path);
        return { name: key, write: helpers.nameFor(key, library), display: Editor.app.titleOfDoc(path, other), uses: [Editor.workshop.card.KIND_WORDS[Editor.workshop.board.kindOf(path, other)] ?? ""] };
      });
  };

  const instance = (doc, ctx) => {
    const list = T().rows(doc) ?? [];
    /* Rows left as they were keep their own text; a changed or new row is written as a map. */
    const save = (next) => { write(ctx, () => { doc.meta[keyOf(doc.meta, "entries")] = next.map((row) => (list.includes(row) ? row.raw : toMap(row))); }); redraw(); };
    const chances = T().chances(doc, ctx?.path, ctx?.library);
    return {
      claims: [{ key: "entries" }],
      parts: [
        { text: "Rows:" },
        {
          blank: "rows",
          rows: list.map((row, i) => ({ ...row, ...chances[i], label: row.nothing ? "nothing" : row.tag !== undefined ? `everything tagged ${row.tag}` : shownName(row.table !== undefined ? "table" : "item", String(row.pick ?? row.table)) })),
          hasNothing: list.some((row) => row.nothing),
          words: (chance) => T().words(chance),
          setWeight: (i, text) => {
            const n = Number(String(text).trim());
            if (!Number.isInteger(n) || n < 0) return false;
            save(list.map((row, j) => (j === i ? { ...row, weight: n } : row)));
            return true;
          },
          remove: (i) => save(list.filter((_, j) => j !== i)),
          add: async (form) => {
            if (form === "nothing") return save([...list, { nothing: true, weight: 1 }]);
            const result = form === "tag" ? await Editor.workshop.pulls.pickTag("A tag for this table")
              : form === "table" ? await T().pickTable("A table inside this one")
                : await Editor.workshop.pick({ kind: "element", word: "element", title: "An element for this table", items: elements(doc), create: null });
            if (!result?.name) return;
            save([...list, { [form === "element" ? "pick" : form]: result.write ?? result.name, weight: 1 }]);
          },
          change: async (i) => {
            const row = list[i];
            const result = row.table !== undefined ? await T().pickTable() : await Editor.workshop.pick({ kind: "element", word: "element", title: "An element for this table", items: elements(doc), create: null });
            if (result?.name) save(list.map((other, j) => (j === i ? { ...other, [row.table !== undefined ? "table" : "pick"]: result.name } : other)));
          },
        },
      ],
    };
  };

  register({
    id: "rows", fits: ["table"], tool: "tables", label: "Rows", single: true,
    explain: "What can come out of this table, and how often: elements, whole tags, other tables, or nothing.",
    find: (doc, ctx) => (T().rows(doc) ? [instance(doc, ctx)] : []),
    draft: (doc, ctx) => instance(doc, ctx),
  });
})();
