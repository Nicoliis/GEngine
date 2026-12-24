/* The summary of a document in plain words, made of parts. Each part comes from the flow step that edits it,
   so the card and the flow always say the same thing:
     Tonic — consumable. When used: +5 Food, −2 Nerve.
   Whatever no step covers (an author's own key, a branch inside an effect list...) is listed under "also",
   each with the spot and the detailed view that edits it. Nothing is hidden and nothing is rewritten. */
(() => {
  const { pick, norm } = Engine;
  const pretty = (text) => { const words = String(text).replace(/[-_]+/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };
  const short = (value) => { const text = Editor.writeValue(value).replace(/\s+/g, " "); return text.length > 50 ? text.slice(0, 49) + "…" : text; };

  const titleOf = (doc, path, type, name) => {
    if (type === "game") return String(pick(doc.meta, "title") ?? "The game itself");
    if (type === "action") return String(pick(doc.meta, "label") ?? "") || "New action";
    const own = name ?? pick(doc.meta, "name");
    if (typeof own === "string" && own.trim() && !own.includes("{{")) return own;
    const file = String(path).split("/").pop().replace(/\.(md|txt)$/i, "");
    return pretty(file === "index" ? String(path).split("/").slice(-2, -1)[0] ?? file : file);
  };

  const summary = (doc, path, type = Editor.flows.typeOf(doc, path), name) => {
    const flow = Editor.flows.get(type);
    const title = titleOf(doc, path, type, name);
    if (!flow || doc.error) return { title, parts: [], also: [] };
    const parts = [], owned = new Set(["type", "id"]);
    for (const step of flow.steps) {
      for (const key of step.owns ?? []) owned.add(norm(key));
      const part = step.part?.(doc);
      if (part) parts.push({ text: part.text, step: step.id, trail: [step.owns?.[0] ?? step.id], sentence: part.sentence !== false });
    }
    const also = [];
    for (const [key, value] of Object.entries(doc.meta)) {
      if (owned.has(norm(key))) continue;
      const trail = [key];
      also.push({ text: `${Editor.schema?.label?.(type === "location" ? "location" : type, key) ?? key}: ${short(value)}`, trail, view: Editor.refs.viewOf(trail) });
    }
    /* Inside the keys a flow owns, what its steps cannot express (a branch, a draw from a bag...). */
    for (const step of flow.steps) also.push(...(step.also?.(doc) ?? []));
    return { title, parts, also };
  };

  summary.sentence = (doc, path, type, name) => {
    const { title, parts } = summary(doc, path, type, name);
    const words = parts.filter((part) => part.sentence).map((part) => part.text);
    return words.length ? `${title} — ${words.join(". ")}.` : title;
  };
  summary.title = titleOf;

  Editor.summary = summary;
})();
