/* How the editor presents each key: its words, and whether it is fixed for the type (always shown) or
   optional (offered as an addition). What a key means, and its default, come from Engine.schema. */
(() => {
  const { norm } = Engine;

  /* What the engine does with a document. It says nothing about where the file lives. */
  Editor.KINDS = [
    { type: "", icon: "📄", label: "Page", about: "Text, a choice, or anything else" },
    { type: "list", icon: "📋", label: "List", about: "Lines to draw from at random" },
    { type: "location", icon: "📍", label: "Place", about: "Somewhere the player can be" },
    { type: "scene", icon: "🎭", label: "Scene", about: "A moment that takes over until it ends" },
    { type: "item", icon: "🎒", label: "Item", about: "Something to carry and use" },
    { type: "stat", icon: "❤️", label: "Number", about: "Health, money, courage…" },
    { type: "lore", icon: "📜", label: "Lore", about: "Something to read in the journal" },
  ];

  const FIXED = {
    game: ["title", "start"],
    location: ["adjacent", "exits", "access"],
    scene: ["choices", "as"],
    item: ["kind", "use-label"],
    stat: ["start", "min", "max", "display"],
    lore: [],
    "": [],
  };

  /* [label, hint] for every type, then the words a type uses differently. */
  const WORDS = {
    name: ["Name shown to players"], type: ["What it is"],
    step: ["Joins at step", "Empty: only when something pulls it in"], tags: ["Tags", "Like  night, water"],
    available: ["Available if", "Empty: always"],
    title: ["Title of the game", "Saves are stored under it"], start: ["Play opens at"],
    results: ["Show results as"], theme: ["Colours"], labels: ["Interface words"],
    actions: ["What the player can do"], "on-turn": ["After every decision"],
    adjacent: ["Connects both ways"], exits: ["One-way exits"], access: ["Can be entered if", "Empty: always"],
    blocked: ["Why it cannot"], hidden: ["Hidden while"],
    "on-enter": ["Each time the player enters"], "on-first-enter": ["The first time only"],
    choices: ["Offers these to choose from"], as: ["Remember the choice as", "Then write {{name.name}}"],
    "on-choose": ["After any choice"],
    kind: ["Kind"], "use-label": ["Button text"], "use-if": ["Usable if"], "on-use": ["When used"],
    "on-gain": ["When gained"], passive: ["While carried", "Like  might: 1"],
    min: ["Minimum"], max: ["Maximum"], display: ["Shown as"], index: ["Display order", "Lowest first"],
    "on-empty": ["When it reaches its minimum"],
    "choose-if": ["As a choice: allowed if"], entrance: ["A section: leads to"],
  };
  const BY_TYPE = {
    location: { "on-turn": ["After each decision here"] },
    stat: { start: ["Starts at"] },
    "": { blocked: ["As a choice: why not"], "on-choose": ["As a choice: when chosen"] },
  };

  const words = (type, key) => BY_TYPE[type]?.[key] ?? WORDS[key] ?? [Editor.pretty?.(key) ?? key];

  /* One key as the editor shows it: Engine.schema's meaning plus words and group. */
  const field = (type, key) => {
    const [label, hint] = words(type, key);
    const fixed = (FIXED[type] ?? []).some((name) => norm(name) === norm(key));
    return { ...Engine.schema.describe(type, key), group: fixed ? "fixed" : "optional", label, hint };
  };

  Editor.schema = {
    field,
    /* Every key the type understands, as fields, fixed ones first. */
    fields: (type) => {
      const all = Engine.schema.keys(type).filter(({ key }) => key !== "name" && key !== "type").map(({ key }) => field(type, key));
      return [...all.filter((f) => f.group === "fixed"), ...all.filter((f) => f.group === "optional")];
    },
    fixed: (type) => FIXED[type] ?? [],
    label: (type, key) => words(type, key)[0],
  };

  /* The one rule for a file name made from a name, shared by the quick flows and Workshop mode. */
  Editor.slugOf = (name) => String(name).trim().toLowerCase().replace(/[<>:"|?*\\/]+/g, "").replace(/\s+/g, "-").replace(/^\.+/, "");
})();
