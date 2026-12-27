/* Pins for locks on places: "Locked until …, saying …" (access and blocked) and "Hidden until …" (hidden, written
   as not (…)). Only simple conditions are shown; any other is left to an Advanced pin, exactly as written. */
(() => {
  const { pick } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, isSimple, write, put } = helpers;
  const read = (text) => Editor.condition.read(text);

  /* ---------- Locked until ---------- */

  const locked = (doc, ctx, present) => ({
    claims: present ? [{ key: "access" }, ...(pick(doc.meta, "blocked") !== undefined ? [{ key: "blocked" }] : [])] : [],
    parts: [
      { text: "Locked until" },
      { blank: "condition", tree: read(present ? pick(doc.meta, "access") : ""), set: (tree) => write(ctx, () => put(doc.meta, "access", Editor.condition.write(tree, pick(doc.meta, "access")))),
        get: () => read(pick(doc.meta, "access") ?? "") },
      { text: ", saying" },
      { blank: "text", value: String(pick(doc.meta, "blocked") ?? ""), placeholder: "What the player is told while it is locked", set: (text) => write(ctx, () => put(doc.meta, "blocked", text)) },
    ],
    remove: present ? () => write(ctx, () => { delete doc.meta[keyOf(doc.meta, "access")]; delete doc.meta[keyOf(doc.meta, "blocked")]; }) : null,
  });

  register({
    id: "locked-until", fits: ["place"], tool: "conditions", label: "Locked until…", explain: "The place shows, but cannot be entered until something is true.", single: true,
    find: (doc, ctx) => {
      const access = pick(doc.meta, "access");
      const blocked = pick(doc.meta, "blocked");
      if (typeof access !== "string" || !isSimple(read(access))) return [];
      if (blocked !== undefined && typeof blocked !== "string") return [];
      return [locked(doc, ctx, true)];
    },
    draft: (doc, ctx) => locked(doc, ctx, false),
  });

  /* ---------- Hidden until ---------- */

  /* hidden: not (A and B) / not A  ->  the condition that reveals it, A and B / A. */
  const revealing = (text) => {
    const tree = read(text);
    if (!tree || tree.t !== "group") return null;
    if (tree.not) { const inner = { ...tree, not: false }; return isSimple(inner) ? inner : null; }
    if (tree.items.length === 1 && tree.items[0].t === "check" && tree.items[0].not) {
      const inner = { ...tree, items: [{ ...tree.items[0], not: false }] };
      return isSimple(inner) ? inner : null;
    }
    return null;
  };
  /* The condition that reveals it -> the hidden condition, kept as written when it means the same. */
  const hiding = (inner, original) => {
    if (!inner.items.length) return undefined;
    const outer = inner.items.length === 1 ? { ...inner, items: [{ ...inner.items[0], not: true }] } : { ...inner, not: true };
    return Editor.condition.write(outer, original);
  };

  const secret = (doc, ctx, inner) => ({
    claims: inner ? [{ key: "hidden" }] : [],
    parts: [
      { text: "Hidden until" },
      { blank: "condition", tree: inner ?? read(""), set: (tree) => write(ctx, () => put(doc.meta, "hidden", hiding(tree, pick(doc.meta, "hidden")))),
        get: () => revealing(String(pick(doc.meta, "hidden") ?? "")) ?? read("") },
    ],
    remove: inner ? () => write(ctx, () => delete doc.meta[keyOf(doc.meta, "hidden")]) : null,
  });

  register({
    id: "secret-until", fits: ["place"], tool: "secret", label: "Hidden until…", explain: "The place does not show at all until something is true.", single: true,
    find: (doc, ctx) => {
      const hidden = pick(doc.meta, "hidden");
      const inner = typeof hidden === "string" ? revealing(hidden) : null;
      return inner ? [secret(doc, ctx, inner)] : [];
    },
    draft: (doc, ctx) => secret(doc, ctx, null),
  });
})();
