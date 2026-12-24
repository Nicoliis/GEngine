/* The quick flow for a place: what it is called and like, what it connects to, and (optional) what the
   player can do there and what happens on entering. */
(() => {
  const { pick, toList, norm } = Engine;
  const { common, controls } = Editor.flows;

  const placeOptions = (ctx) => Editor.refs.entities("place")
    .filter((e) => !e.dynamic && e.doc && (e.facts.type === "location" || e.facts.type === "section") && e.doc !== keyOf(ctx.run.path ?? ""))
    .map((e) => ({ value: Editor.seekers.nameToWrite(e), label: e.display }));
  const keyOf = (path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();

  Editor.flows.register("location", {
    title: () => "place",
    /* Named while connecting another place: it connects back. */
    defaults: (doc, context) => { if (context?.step === "connections" && context.from) doc.meta.adjacent = context.from; },
    steps: [
      common.type,
      common.name,
      common.prose("What is it like there?", "Three stalls and a well."),
      {
        id: "connections", ask: "Where can the player go from here?", owns: ["adjacent"],
        read: (doc) => toList(pick(doc.meta, "adjacent")).filter((name) => typeof name === "string" && !Engine.isCommand(name)),
        write: (doc, names) => {
          const key = Editor.Controls.keyOf(doc.meta, "adjacent");
          const now = toList(doc.meta[key]);
          if (JSON.stringify(now) === JSON.stringify(names)) return;
          if (!names.length) delete doc.meta[key]; else doc.meta[key] = names.length === 1 ? names[0] : names;
        },
        part: (doc) => {
          const names = toList(pick(doc.meta, "adjacent"));
          /* "./hollow" and "../marsh/causeway" are relative to this document: shown by their name */
          const shown = (n) => { const plain = String(n).replace(/^(\.\.?\/)+/, ""); return Editor.refs.entity("place", plain)?.display ?? Editor.refs.entity("place", n)?.display ?? plain; };
          return names.length ? { text: `connects to ${names.map(shown).join(", ")}` } : null;
        },
        control: (names, set, ctx) => {
          const options = placeOptions(ctx);
          for (const name of names) if (!options.some((o) => norm(o.value) === norm(name))) options.push({ value: name, label: Editor.refs.entity("place", name)?.display ?? name });
          return controls.pickMany(options, names, set, {
            label: "Find a place",
            create: (typed) => {
              const slug = Editor.flows.slugOf(typed);
              ctx.queue({ type: "location", name: typed, context: { step: "connections", from: ctx.run.path ? keyOf(ctx.run.path) : null } });
              return slug;
            },
          });
        },
      },
      common.actions(),
      common.lines("on-enter", "on-enter", "What happens each time the player enters?", { optional: true, label: "On entering" }),
    ],
  });
})();
