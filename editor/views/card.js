/* The card: the summary of a document, first thing shown when it is opened (spec FR-012).
   Each part of the summary is a button that opens just the step that edits it; optional steps not used yet
   are offered as small additions; whatever no step covers is listed under "Also" and opens the detailed view
   at its spot. The detailed tabs stay one tap away. */
(() => {
  const h = (...args) => Editor.Controls.h(...args);

  const render = (doc, ctx) => {
    const type = Editor.flows.typeOf(doc, ctx.path);
    const flow = Editor.flows.get(type);
    const { title, parts, also } = Editor.summary(doc, ctx.path, type);
    /* A condition or steps part opens its construction screen at once; it writes once, as one undo entry (spec 003). */
    const edit = async (stepId) => {
      const step = flow?.steps.find((s) => s.id === stepId);
      if (!step?.direct) return Editor.flow.editStep(ctx.path, stepId);
      const changed = await step.direct(doc, ctx);
      if (!changed) return;
      Editor.Controls.put(doc.meta, step.owns[0], changed.next);
      ctx.redraw();
    };
    const has = (id) => flow?.steps.some((step) => step.id === id);
    const titleStep = has("name") ? "name" : has("title") ? "title" : has("label") ? "label" : null;
    const prose = parts.find((part) => part.step === "prose");
    const sentence = parts.filter((part) => part.sentence);
    const filled = new Set(parts.map((part) => part.step));
    const additions = (flow?.steps ?? []).filter((step) => step.optional && !filled.has(step.id) && (!step.when || step.when(doc, { run: {}, documents: () => new Map(), refs: Editor.refs })));
    const icon = (Editor.KINDS.find((kind) => kind.type === (type === "page" ? "" : type)) ?? {}).icon ?? (type === "game" ? "⭐" : "📄");

    return h("div", { className: "card-view page" },
      h("button", { type: "button", className: "card-title", "data-trail": '["name"]', disabled: !titleStep, onclick: () => titleStep && edit(titleStep), "aria-label": `Name: ${title}. Change it` },
        h("span", { className: "icon" }, icon), h("span", {}, title)),
      has("prose") && h("button", { type: "button", className: "part prose-part", "data-trail": '["body"]', onclick: () => edit("prose") },
        prose ? doc.body.trim().split("\n\n")[0] : "+ Write what it says"),
      h("div", { className: "card-parts" }, sentence.map((part) => h("button", {
        type: "button", className: "part chip", "data-trail": JSON.stringify(part.trail), onclick: () => edit(part.step),
      }, part.text))),
      additions.length > 0 && h("div", { className: "card-add pills" }, additions.map((step) => h("button", {
        type: "button", className: "add-part", onclick: () => edit(step.id),
      }, `+ ${step.label ?? step.ask.replace(/\?$/, "")}`))),
      also.length > 0 && h("section", { className: "also" }, h("h3", {}, "Also"), also.map((line) => h("button", {
        type: "button", className: "link", "data-trail": JSON.stringify(line.trail), onclick: () => Editor.reveal({ path: ctx.path, trail: line.trail, view: line.view }),
      }, line.text))),
      h("div", { className: "card-tabs pair" }, h("small", {}, "Everything in detail:"),
        Editor.views.applicable(doc, ctx).filter((view) => view.id !== "card").map((view) => h("button", { type: "button", onclick: () => ctx.open(ctx.path, view.id) }, view.label))));
  };

  Editor.views.register({
    id: "card",
    label: "Summary",
    order: -1,
    applies: (doc, ctx) => !doc.error && ctx.type !== "list",
    render,
  });
})();
