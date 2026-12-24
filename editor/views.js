/* The views of a document: each one shows one aspect of it (its text, its header, its actions, its map).
   A view is one file in editor/views/ that calls Editor.views.register({ id, label, order, applies, render }).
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
})();
