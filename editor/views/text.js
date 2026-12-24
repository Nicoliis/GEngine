/* The Text view: the whole file as it is written, for anything the other views do not cover.
   While the header cannot be read, the text is kept exactly as typed and the reason is shown above it. */
(() => {
  const { h } = Editor.Controls;

  Editor.views.register({
    id: "text",
    label: "Text",
    order: 0,
    applies: () => true,
    render(doc, ctx) {
      const note = h("p", { className: "bad", role: "status" }, doc.error);
      const box = h("textarea", {
        className: "code whole", spellcheck: false, "aria-label": "The whole file",
        value: Editor.writeDocument(doc).replace(/\r\n/g, "\n"),
        "data-trail": "[]",
      });
      box.addEventListener("input", () => {
        const next = Editor.readDocument(box.value);
        note.textContent = next.error;
        /* What was typed becomes the document; its header is kept as typed until a value changes elsewhere. */
        ctx.replace({ ...next, original: structuredClone(next.meta), crlf: doc.crlf });
      });
      return h("div", { className: "text-view" }, note, box);
    },
  });
})();
