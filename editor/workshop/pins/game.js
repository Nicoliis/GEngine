/* Pins of the game card: its title (written on the card's top line, not shown as a pin) and where play starts. */
(() => {
  const { pick } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { keyOf, put, write } = helpers;
  const plainName = (value) => typeof value === "string" && value.trim() && !value.includes("{{") && !Engine.isCommand(value);

  register({
    id: "title", fits: ["game"], tool: "card:game", label: "Title", explain: "The name of the game, on the title screen.", single: true, hidden: true,
    find: (doc) => (typeof pick(doc.meta, "title") === "string" ? [{ claims: [{ key: "title" }], parts: [] }] : []),
  });

  const startsAt = (doc, ctx, value) => ({
    claims: value === undefined ? [] : [{ key: "start" }],
    parts: [
      { text: "Play starts at" },
      { blank: "name", kind: "place", value: value ?? "", set: (name) => write(ctx, () => put(doc.meta, "start", name)) },
    ],
    remove: value === undefined ? null : () => write(ctx, () => delete doc.meta[keyOf(doc.meta, "start")]),
  });

  register({
    id: "starts-at", fits: ["game"], tool: "card:game", label: "Play starts at", explain: "The place or scene where play opens.", single: true,
    find: (doc, ctx) => {
      const value = pick(doc.meta, "start");
      return plainName(value) ? [startsAt(doc, ctx, value)] : [];
    },
    draft: (doc, ctx) => startsAt(doc, ctx, undefined),
  });
})();
