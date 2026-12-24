/* The quick flow for the game itself (game.md): its title, where play starts, and (optional) what happens after
   every decision. Colours and interface words stay in the detailed views. New game opens this flow first. */
(() => {
  const { pick } = Engine;
  const { common, controls } = Editor.flows;

  Editor.flows.register("game", {
    title: () => "game",
    steps: [
      {
        id: "title", ask: "What is the game called?", owns: ["title"],
        read: (doc) => String(pick(doc.meta, "title") ?? ""),
        check: (answer) => (answer.trim() ? null : "Give the game a title."),
        write: (doc, answer) => { const key = Editor.Controls.keyOf(doc.meta, "title"); if (doc.meta[key] !== answer.trim()) doc.meta[key] = answer.trim(); },
        control: (answer, set) => controls.text(answer, set, { "aria-label": "Title of the game", placeholder: "The Lamplighter's Errand", className: "big" }),
      },
      {
        id: "start", ask: "Where does play start?", owns: ["start"],
        read: (doc) => String(pick(doc.meta, "start") ?? ""),
        check: (answer) => (answer ? null : "Choose where play starts."),
        write: (doc, answer) => { const key = Editor.Controls.keyOf(doc.meta, "start"); if (doc.meta[key] !== answer) doc.meta[key] = answer; },
        part: (doc) => (pick(doc.meta, "start") ? { text: `starts at ${Editor.refs.entity("place", pick(doc.meta, "start"))?.display ?? pick(doc.meta, "start")}` } : null),
        control: (answer, set, ctx) => {
          const options = Editor.refs.entities("place").filter((e) => !e.dynamic && e.doc).map((e) => ({ value: Editor.seekers.nameToWrite(e), label: e.display }));
          return controls.pickMany(options, answer ? [answer] : [], (names) => set(names[0] ?? ""), {
            single: true, label: "Find a place or scene",
            create: (typed) => { ctx.queue({ type: "location", name: typed, context: {} }); return Editor.flows.slugOf(typed); },
          });
        },
      },
      common.lines("on-turn", "on-turn", "What happens after every decision?", { optional: true, label: "After every decision" }),
    ],
  });
})();
