/* Reads every document when the game loads and reports mistakes before anyone plays into them:
   conditions that cannot be read, unknown effects and commands, names of documents that do not exist.
   Engine.walk finds each piece; this file only decides what is a mistake. */
Engine.check = (library) => {
  const { problems } = Engine;
  const commandNames = () => Object.keys(Engine.commands).join(", ");
  const effectNames = () => Object.keys(Engine.effects).join(", ");

  for (const doc of library.docs.values()) {
    const report = (message, trail) => problems.add(message, doc.path, trail ? { trail } : null);
    /* xor, nand and nor became words of conditions: a document with one of those names can no longer be named bare. */
    if (["xor", "nand", "nor"].includes(doc.id)) report(`"${doc.id}" is now a word of conditions (xor, nand, nor). Rename this document so conditions can name it.`);
    const name = ({ text, trail }) => {
      if (!text.includes("{{") && !library.find(text, doc.key)) report(`There is no document called "${text}".`, trail);
    };

    /* A weighted table (spec 007): every row names something that exists, with a whole-number weight; the weights
       add up to more than 0; and no table reaches itself through its rows. */
    if (doc.type === "table") {
      const rows = Engine.tableRows(doc);
      let total = 0;
      rows.forEach((row, i) => {
        const trail = ["entries", i];
        const at = `Row ${i + 1}`;
        if (!(Number.isInteger(row.weight) && row.weight >= 0)) report(`${at}: the weight must be a whole number of 0 or more, not "${row.weight}".`, trail);
        else total += row.weight;
        if (row.pick !== undefined) { if (!library.find(String(row.pick), doc.key)) report(`${at}: there is no document called "${row.pick}".`, trail); }
        else if (row.tag !== undefined) {
          const tag = Engine.norm(String(row.tag));
          if (![...library.docs.values()].some((other) => other.tags.includes(tag) && other.key !== Engine.START_FILE)) report(`${at}: nothing in the game is tagged "${row.tag}".`, trail);
        } else if (row.table !== undefined) {
          const inner = library.find(String(row.table), doc.key);
          if (!inner) report(`${at}: there is no table called "${row.table}".`, trail);
          else if (inner.type !== "table") report(`${at}: "${row.table}" is not a table.`, trail);
        } else if (!row.nothing) report(`${at}: a row is one element (pick), one tag (tag), another table (table) or nothing (nothing: true).`, trail);
      });
      if (!rows.length) report("This table has no rows yet: nothing can come out of it.", ["entries"]);
      else if (total === 0) report("The weights of this table add up to 0: nothing can come out of it.", ["entries"]);
      /* Through inner tables, never back to itself. */
      const loop = (key, path) => {
        const here = library.docs.get(key);
        for (const row of here ? Engine.tableRows(here) : []) {
          if (row.table === undefined) continue;
          const inner = library.find(String(row.table), key);
          if (!inner || inner.type !== "table") continue;
          if (inner.key === doc.key) return [...path, inner.key];
          if (!path.includes(inner.key)) { const found = loop(inner.key, [...path, inner.key]); if (found) return found; }
        }
        return null;
      };
      const cycle = loop(doc.key, [doc.key]);
      if (cycle) report(`This table reaches itself: ${cycle.map((key) => key.split("/").pop()).join(" → ")}.`, ["entries"]);
    }

    Engine.walk(doc, {
      error: ({ message, trail }) => report(message, trail),
      name,
      proseLink: name,
      effect: ({ verb, key, trail }) => {
        if (!Engine.effects[verb]) report(`Unknown effect "${key}". Effects: ${effectNames()}, if / then / else.`, trail);
      },
      command: ({ text, name: command, args, trail }) => {
        if (!Engine.commands[command]) return report(`Unknown command in "${text}". Commands: ${commandNames()}.`, trail);
        const target = args[0] ?? "";
        if (["roll", "calc", "doc"].includes(command) || Engine.isCommand(target) || target.includes("{{")) return;
        /* A draw by tag from the whole game: something must carry every tag. */
        if (/^tag\s*=/i.test(target)) {
          const tags = args.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => Engine.norm(arg.split("=")[1]));
          const found = library.everything(tags).entries.some(({ doc }) => tags.every((tag) => doc.tags.includes(tag)));
          if (!found) report(`Nothing in the game is tagged "${args.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => arg.split("=")[1].trim()).join(", ")}" to draw from.`, trail);
          return;
        }
        if (!library.bag(target, doc.key)) report(`There is no folder or file called "${target}" to draw from.`, trail);
      },
    });
  }
};
