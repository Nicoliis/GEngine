/* The quick flow for a list: what it is called, then its lines, one per field. The game draws one at random. */
(() => {
  const { common } = Editor.flows;
  const split = (body) => {
    const lines = body.split("\n").map((line) => line.trim()).filter(Boolean);
    const notes = [];
    while (/^#+\s/.test(lines[0] ?? "")) notes.push(lines.shift());
    return { notes, items: lines.map((line) => line.replace(/^[-*]\s+/, "")) };
  };

  Editor.flows.register("list", {
    title: () => "list",
    steps: [
      common.type,
      common.name,
      {
        id: "lines", ask: "What are its lines?", owns: [],
        read: (doc) => split(doc.body).items,
        write: (doc, items) => {
          const { notes, items: now } = split(doc.body);
          const kept = items.map((item) => item.trim()).filter(Boolean);
          if (JSON.stringify(kept) === JSON.stringify(now)) return;
          doc.body = [...notes, ...kept.map((item) => `- ${item}`)].join("\n");
        },
        part: (doc) => { const n = split(doc.body).items.length; return n ? { text: `${n} line${n === 1 ? "" : "s"}` } : null; },
        control: (items, set) => {
          if (!items.length) items.push("");
          return Editor.ui.mount("flows/list-lines", { items, set });
        },
      },
    ],
  });
})();
