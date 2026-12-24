/* The quick flow for lore: what it is called and what it says, and (optional) where it is learned:
   at a place (the first time the player enters) or by an action. Teaching changes those other documents,
   which the runner records together with the new lore as one change. */
(() => {
  const { pick } = Engine;
  const { common, controls } = Editor.flows;

  const spots = (ctx) => {
    const out = [];
    for (const [path, doc] of ctx.documents()) {
      const type = Editor.flows.typeOf(doc, path);
      const title = Editor.summary.title(doc, path, type);
      if (type === "location") out.push({ value: `place:${path}`, label: `At ${title}, on first entering` });
      const actions = pick(doc.meta, "actions");
      if (Array.isArray(actions)) actions.forEach((action, i) => out.push({ value: `action:${path}#${i}`, label: `${title}: ${pick(action, "label") ?? "an action"}` }));
    }
    return out;
  };
  const append = (value, effect) => (value === undefined || value === "" ? [effect] : Array.isArray(value) ? [...value, effect] : [value, effect]);

  Editor.flows.register("lore", {
    title: () => "lore",
    steps: [
      common.type,
      common.name,
      common.prose("What does it say?", "The old gate stands where the road ends."),
      {
        id: "taught-where", ask: "Where is it learned?", optional: true, owns: [],
        read: (doc, ctx) => ctx.run.teach ?? [],
        write: (doc, answer, ctx) => { ctx.run.teach = answer; },
        control: (answer, set, ctx) => controls.pickMany(spots(ctx), answer, set, { label: "Find a place or an action" }),
      },
    ],
    /* The places and actions that will teach it. */
    extra: (doc, run) => {
      const name = (run.path ?? "").split("/").pop().replace(/\.(md|txt)$/i, "");
      return (run.teach ?? []).map((spot) => {
        const [kind, rest] = spot.split(/:(.*)/s);
        const [path, index] = kind === "action" ? rest.split("#") : [rest];
        return {
          path,
          apply: (other) => {
            if (kind === "place") {
              const key = Editor.Controls.keyOf(other.meta, "on-first-enter");
              other.meta[key] = append(other.meta[key], { learn: name });
            } else {
              const action = pick(other.meta, "actions")?.[Number(index)];
              if (!action) return;
              const key = Editor.Controls.keyOf(action, "do");
              action[key] = append(action[key], { learn: name });
            }
          },
        };
      });
    },
  });
})();
