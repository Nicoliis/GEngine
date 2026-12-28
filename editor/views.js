/* The views of a document: each one shows one aspect of it (its text, its header, its actions, its map).
   A view is one element in editor/elements/views/ whose script calls Editor.views.register({ id, label, order, applies,
   render }); render returns Editor.ui.mount("views/<id>", { doc, ctx }).
   All views edit the same document object in place, so an edit in one shows in every other.
   See specs/001-editor-multi-view/contracts/views.md for the context each view receives. */
(() => {
  const views = [];
  Editor.views = {
    register: (view) => {
      const at = views.findIndex((other) => other.id === view.id);
      if (at >= 0) views.splice(at, 1);
      views.push(view);
      views.sort((a, b) => a.order - b.order);
    },
    all: () => [...views],
    get: (id) => views.find((view) => view.id === id) ?? null,
    /* The views that apply to this document, in tab order. A header that cannot be read allows only its text. */
    applicable: (doc, ctx) => views.filter((view) => (doc.error ? view.id === "text" : view.applies(doc, ctx))),
  };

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
})();
