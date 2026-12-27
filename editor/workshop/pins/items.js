/* Pins of an item: whether it is used up or kept when used (kind), and "Can only be used if …" (use-if).
   What using it does is the "When used" pin (pins/actions.js). */
(() => {
  const { pick, norm } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, isSimple, write, put } = helpers;

  register({
    id: "used-up", fits: ["item"], tool: "card:item", label: "Used up or kept", explain: "Whether using it spends it.", single: true,
    find: (doc, ctx) => {
      const kind = pick(doc.meta, "kind");
      if (kind !== undefined && !["tool", "consumable"].includes(norm(String(kind)))) return [];
      return [{
        claims: [{ key: "kind" }],
        parts: [{ blank: "choice", value: norm(String(kind ?? "tool")) === "consumable" ? "consumable" : "tool",
          options: [{ value: "consumable", label: "Used up when used" }, { value: "tool", label: "Kept when used" }],
          set: (value) => write(ctx, () => put(doc.meta, "kind", value === "tool" && kind === undefined ? undefined : value)) }],
      }];
    },
  });

  const usable = (doc, ctx, present) => ({
    claims: present ? [{ key: "use-if" }] : [],
    parts: [
      { text: "Can only be used if" },
      { blank: "condition", tree: Editor.condition.read(present ? pick(doc.meta, "use-if") : ""), set: (tree) => write(ctx, () => put(doc.meta, "use-if", Editor.condition.write(tree, pick(doc.meta, "use-if")))),
        get: () => Editor.condition.read(pick(doc.meta, "use-if") ?? "") },
    ],
    remove: present ? () => write(ctx, () => delete doc.meta[keyOf(doc.meta, "use-if")]) : null,
  });

  register({
    id: "usable-if", fits: ["item"], tool: "conditions", label: "Can only be used if…", explain: "The item can be used only while something is true.", single: true,
    find: (doc, ctx) => {
      const value = pick(doc.meta, "use-if");
      return typeof value === "string" && isSimple(Editor.condition.read(value)) ? [usable(doc, ctx, true)] : [];
    },
    draft: (doc, ctx) => usable(doc, ctx, false),
  });
})();
