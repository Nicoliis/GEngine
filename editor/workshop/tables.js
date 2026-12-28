/* Weighted tables on a card (spec 007): each row's chance, worked out by the engine's own flattening
   (Engine.tableLeaves), so what the card shows is what play draws. Availability is not judged here: the card shows
   the chances the files write.
     rows(doc) -> [row] | null      the rows, or null when one is not a form the card can show (it stays Advanced)
     chances(doc, path, library?) -> [{ chance, each, count }] per row
     words(chance) -> "about 19%" · "under 1%" · "none" */
(() => {
  const { norm } = Engine;
  const FORMS = ["pick", "tag", "table", "nothing"];

  const rows = (doc) => {
    const list = Engine.tableRows(doc);
    const raw = Engine.pick(doc.meta, "entries");
    if (raw !== undefined && !Array.isArray(raw)) return null;
    return list.every((row) => FORMS.some((form) => row[form] !== undefined) && Number.isInteger(row.weight) && row.weight >= 0) ? list : null;
  };

  /* A row's weight counts only when it can give something: what it names exists (a tag someone carries, a table
     with leaves). Its chance is that weight over the table's total; a tag row's is shared by its carriers. */
  const chances = (doc, path, library = Editor.app?.library?.()) => {
    const key = Editor.workshop.board.keyOf(path ?? "");
    const list = Engine.tableRows(doc);
    if (!library) return list.map(() => ({ chance: 0, each: 0, count: 0 }));
    const effective = list.map((row) => {
      const weight = Number(row.weight) > 0 ? Number(row.weight) : 0;
      if (row.nothing) return { weight, count: 1 };
      if (row.pick !== undefined) return { weight: library.find(String(row.pick), key) ? weight : 0, count: 1 };
      if (row.tag !== undefined) {
        const tag = norm(String(row.tag));
        const count = [...library.docs.values()].filter((other) => other.key !== Engine.START_FILE && !other.isIndex && other.tags.includes(tag)).length;
        return { weight: count ? weight : 0, count };
      }
      if (row.table !== undefined) {
        const inner = library.find(String(row.table), key);
        const ok = inner?.type === "table" && inner.key !== key && Engine.tableLeaves(library, library.tableBag(inner), () => true, [key]).length > 0;
        return { weight: ok ? weight : 0, count: 1 };
      }
      return { weight: 0, count: 0 };
    });
    const total = effective.reduce((sum, row) => sum + row.weight, 0);
    return effective.map((row) => {
      const chance = total ? row.weight / total : 0;
      return { chance, each: row.count ? chance / row.count : 0, count: row.count };
    });
  };

  const words = (chance) => (chance <= 0 ? "none" : chance < 0.005 ? "under 1%" : `about ${Math.round(chance * 100)}%`);

  /* The game's tables, for a picker. */
  const all = () => {
    const library = Editor.app?.library?.();
    return library ? [...library.docs.values()].filter((doc) => doc.type === "table").map((doc) => ({
      name: doc.key, write: Editor.workshop.pins.helpers.nameFor(doc.key, library),
      display: Editor.app.titleOfDoc(doc.path, Editor.app.documents().get(doc.path)),
      uses: [`${library.tableBag(doc).entries.length} can come out`],
    })) : [];
  };
  const pickTable = (title = "Choose a table") => Editor.workshop.pick({ kind: "table", word: "table", title, items: all(), create: null });

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.tables = { rows, chances, words, all, pickTable };
})();
