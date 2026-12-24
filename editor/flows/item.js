/* The quick flow for an item: what it is called, what it looks like, whether it is used up, what using it
   does, and (optional) when it can be used and what it changes while carried. */
(() => {
  const { pick } = Engine;
  const { common, controls } = Editor.flows;
  const keyOf = (meta, name) => Editor.Controls.keyOf(meta, name);

  /* passive: { nerve: 1 } is a plain map, not a list of effects: only add / take away lines. */
  const passive = {
    id: "passive", ask: "What does it change while carried?", optional: true, owns: ["passive"], label: "While carried",
    read: (doc) => Object.entries(pick(doc.meta, "passive") ?? {}).map(([stat, n]) => (Number(n) < 0 ? { word: "take away", stat, amount: -Number(n) } : { word: "add", stat, amount: n })),
    complete: (lines) => Editor.lines.complete(lines),
    write: (doc, lines) => {
      const key = keyOf(doc.meta, "passive");
      const map = Object.fromEntries(lines.map((line) => [line.stat, line.word === "take away" ? -Number(line.amount) : Number(line.amount)]));
      if (JSON.stringify(map) === JSON.stringify(doc.meta[key] ?? {})) return;
      if (Object.keys(map).length) doc.meta[key] = map; else delete doc.meta[key];
    },
    part: (doc) => {
      const map = pick(doc.meta, "passive");
      return map && Object.keys(map).length ? { text: `While carried: ${passive.read(doc).map(Editor.lines.short).join(", ")}` } : null;
    },
    control: (lines, set, ctx) => Editor.lines.control(lines, () => set(lines), ctx, { words: ["add", "take away"], quickStats: true }),
  };

  Editor.flows.register("item", {
    title: () => "item",
    /* Named in a "give" line or while saying what something does when used: most likely used up. */
    defaults: (doc, context) => {
      if (context?.word === "give" || context?.step === "on-use") doc.meta.kind = "consumable";
    },
    steps: [
      common.type,
      common.name,
      common.prose("What does it look like?", "A round loaf, still a little warm."),
      {
        id: "kind", ask: "Is it used up when used?", owns: ["kind"],
        read: (doc) => String(pick(doc.meta, "kind") ?? "tool").toLowerCase(),
        write: (doc, answer) => {
          const key = keyOf(doc.meta, "kind");
          const now = doc.meta[key];
          if (String(now ?? "tool").toLowerCase() === answer) return;
          if (answer === "tool" && now === undefined) return;
          doc.meta[key] = answer;
        },
        part: (doc) => ({ text: String(pick(doc.meta, "kind") ?? "tool").toLowerCase() }),
        control: (answer, set) => controls.choose([
          { value: "tool", label: "Tool", about: "Stays; can be used again" },
          { value: "consumable", label: "Consumable", about: "Gone once used" },
        ], answer, set),
      },
      { ...common.lines("on-use", "on-use", "What happens when it is used?", { label: "When used" }), control: (lines, set, ctx) => Editor.lines.control(lines, () => set(lines), ctx, { quickStats: true }) },
      common.lines("use-if", "use-if", "When can it be used?", { optional: true, condition: true, label: "Usable if" }),
      passive,
    ],
  });
})();
