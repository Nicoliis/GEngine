/* The List view: a file that is only lines to draw from at random, edited one line at a time. */
(() => {
  const { h, button } = Editor.Controls;

  /* A file that is only a list: bullets, or a few short lines, with optional # notes on top. */
  Editor.asList = (doc) => {
    if (doc.asList !== undefined) return doc.asList;
    if (doc.error || Object.keys(doc.meta).length) return false;
    const lines = doc.body.split("\n").map((line) => line.trim()).filter(Boolean);
    while (/^#+\s/.test(lines[0] ?? "")) lines.shift();
    if (!lines.length) return false;
    if (lines.every((line) => /^[-*]\s+/.test(line))) return true;
    return lines.length >= 3 && lines.every((line) => line.length <= 60 && !/[.!?]$|\{\{|\[\[|^[#>*-]/.test(line));
  };

  const listEditor = (doc, ctx) => {
    const lines = doc.body.split("\n").map((line) => line.trim()).filter(Boolean);
    const notes = [];
    while (/^#+\s/.test(lines[0] ?? "")) notes.push(lines.shift());
    const bullets = !lines.length || lines.some((line) => /^[-*]\s+/.test(line));
    const items = lines.map((line) => line.replace(/^[-*]\s+/, ""));
    const write = () => {
      doc.body = [...notes, ...items.filter((item) => item.trim()).map((item) => (bullets ? `- ${item.trim()}` : item.trim()))].join("\n");
      ctx.changed();
    };
    const box = h("div", { className: "entries" });
    const draw = (focus) => {
      box.replaceChildren(...items.map((item, i) => h("div", { className: "pair entry" },
        h("input", {
          value: item,
          "aria-label": `Line ${i + 1}`,
          oninput: (event) => { items[i] = event.target.value; write(); },
          onkeydown: (event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            items.splice(i + 1, 0, "");
            draw(i + 1);
          },
        }),
        button("✕", () => { items.splice(i, 1); write(); draw(); }, "Remove"))),
        button("+ Add a line", () => { items.push(""); draw(items.length - 1); }));
      if (focus !== undefined) box.querySelectorAll("input")[focus]?.focus();
    };
    draw();
    return box;
  };

  Editor.views.register({
    id: "list",
    label: "List",
    order: 1,
    applies: (doc, ctx) => !ctx.isGame && Editor.asList(doc),
    render(doc, ctx) {
      doc.asList = true;
      return h("div", { className: "page" },
        h("p", { className: "lead" }, "📋 A list. The game can draw one of these lines at random with ", h("code", {}, `/drawfrom(${ctx.fileName})`), "."),
        listEditor(doc, ctx),
        h("p", {}, button("Write it as a page instead", () => { doc.asList = false; ctx.redraw(); })));
    },
  });
})();
