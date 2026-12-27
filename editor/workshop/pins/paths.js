/* Pins for paths between places: "Leads to" (adjacent: both ways) and "A one-way path to" (exits).
   One pin per name. A list holding a draw or a name decided during play is left to an Advanced pin. */
(() => {
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, write } = helpers;
  const plainName = (value) => typeof value === "string" && value.trim() && !value.includes("{{") && !Engine.isCommand(value);
  const namesOf = (value) => (value === undefined ? [] : Array.isArray(value) ? value : String(value).split(",").map((part) => part.trim()).filter(Boolean));

  /* Writes the names back, as a single name when there is one, and removes the key when there is none. */
  const store = (doc, key, names) => {
    const k = keyOf(doc.meta, key);
    if (!names.length) delete doc.meta[k];
    else doc.meta[k] = names.length === 1 ? names[0] : names;
  };

  const family = (id, key, words, explain) => {
    const instance = (doc, ctx, names, start) => {
      let index = start; /* a draft learns its index once its first answer adds the name */
      return {
        claims: [{ key }],
        parts: [
          { text: words },
          { blank: "name", kind: "place", value: index === undefined ? "" : names[index], set: (name) => write(ctx, () => {
            const now = namesOf(doc.meta[keyOf(doc.meta, key)]);
            if (index === undefined || index >= now.length) { now.push(name); index = now.length - 1; } else now[index] = name;
            store(doc, key, now);
          }) },
        ],
        remove: index === undefined ? null : () => write(ctx, () => {
          const now = namesOf(doc.meta[keyOf(doc.meta, key)]);
          now.splice(index, 1);
          store(doc, key, now);
        }),
      };
    };
    register({
      id, fits: ["place"], tool: "paths", label: words, explain,
      find: (doc, ctx) => {
        const value = doc.meta[keyOf(doc.meta, key)];
        if (value === undefined) return [];
        const names = namesOf(value);
        if (!names.every(plainName)) return [];
        return names.map((_, index) => instance(doc, ctx, names, index));
      },
      draft: (doc, ctx) => ({ ...instance(doc, ctx, [], undefined), claims: [] }),
    });
  };

  family("leads-to", "adjacent", "Leads to", "A path both ways between this place and another.");
  family("one-way", "exits", "A one-way path to", "A path that only goes from here to there.");
})();
