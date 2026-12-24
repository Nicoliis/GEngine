/* The quick flow for a list: what it is called, then its lines, one per field. The game draws one at random. */
(() => {
  const { common } = Editor.flows;
  const h = (...args) => Editor.Controls.h(...args);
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
          const host = h("div", { className: "lines" });
          const draw = (focus) => {
            host.replaceChildren(...items.map((item, i) => h("div", { className: "pair entry" },
              h("input", { value: item, "aria-label": `Line ${i + 1}`, oninput: (e) => { items[i] = e.target.value; set(items); },
                onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); items.splice(i + 1, 0, ""); set(items); draw(i + 1); } } }),
              h("button", { type: "button", className: "remove", "aria-label": `Remove line ${i + 1}`, onclick: () => { items.splice(i, 1); set(items); draw(); } }, "✕"))),
            h("button", { type: "button", className: "add-line", onclick: () => { items.push(""); set(items); draw(items.length - 1); } }, "+ add a line"));
            if (focus !== undefined) host.querySelectorAll("input")[focus]?.focus();
          };
          if (!items.length) items.push("");
          draw();
          return host;
        },
      },
    ],
  });
})();
