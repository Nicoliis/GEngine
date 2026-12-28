/* What the engine means by each key of a header: its role, and the value used when it is absent.
   The checker and the walker read it to know which keys hold conditions, effects or names of documents;
   the editor reads it to choose controls. It describes the engine; it does not change what run.js does. */
(() => {
  const { norm } = Engine;

  /* Roles: condition | names | effects | actions | number | choice | text | raw.
     "link" says what a names key means on the map. Keys here mean the same in every type of document,
     except "start", which is a number in a stat and the opening document in game.md. */
  const ROLES = {
    available: { role: "condition" }, access: { role: "condition" }, hidden: { role: "condition" },
    chooseif: { role: "condition" }, useif: { role: "condition" },
    adjacent: { role: "names", link: "both" }, exits: { role: "names", link: "oneway" },
    entrance: { role: "names", link: "entrance" }, choices: { role: "names", link: "choices" },
    start: { role: "names", link: "start" },
    actions: { role: "actions" },
    step: { role: "number" }, index: { role: "number" }, min: { role: "number" }, max: { role: "number" },
    tags: { role: "text" }, name: { role: "text" }, title: { role: "text" }, blocked: { role: "text" },
    as: { role: "text" }, uselabel: { role: "text" },
    type: { role: "choice", options: ["", "location", "scene", "item", "stat", "lore"] },
    results: { role: "choice", options: ["popup", "inline"], default: "popup" },
    kind: { role: "choice", options: ["tool", "consumable"], default: "tool" },
    display: { role: "choice", options: ["bar", "number", "hidden"], default: "bar if it has a max, else number" },
    passive: { role: "raw" }, theme: { role: "raw" }, labels: { role: "raw" },
  };
  const STAT_START = { role: "number", default: 0 };
  const DEFAULTS = { stat: { start: 0, min: 0, max: "none" } };

  /* The keys each type of document understands, in the order the editor shows them. */
  const TYPES = {
    game: ["title", "start", "on-start", "actions", "on-turn", "results", "theme", "labels"],
    location: ["adjacent", "exits", "access", "blocked", "hidden", "actions", "on-enter", "on-first-enter", "on-turn"],
    scene: ["choices", "as", "actions", "on-choose", "on-enter", "on-first-enter"],
    item: ["kind", "use-label", "use-if", "on-use", "on-gain", "passive"],
    stat: ["start", "min", "max", "display", "index", "on-empty"],
    lore: [],
    /* A weighted table (spec 007): rows of an element, a tag, another table or nothing, each with a weight. */
    table: ["entries"],
    "": ["choose-if", "blocked", "on-choose", "entrance"],
  };
  const COMMON = ["name", "type", "step", "tags", "available"];

  const isEffects = (key) => /^on[-_ ]|^on[A-Z]/.test(key);

  const role = (type, key) => {
    const wanted = norm(key);
    if (wanted === "start" && type === "stat") return "number";
    if (ROLES[wanted]) return ROLES[wanted].role;
    if (isEffects(key)) return "effects";
    return undefined;
  };

  const describe = (type, key) => {
    const wanted = norm(key);
    const base = wanted === "start" && type === "stat" ? STAT_START : ROLES[wanted] ?? (isEffects(key) ? { role: "effects" } : {});
    const fallback = DEFAULTS[type]?.[wanted];
    return { key, ...base, ...(fallback !== undefined ? { default: fallback } : {}) };
  };

  Engine.schema = {
    role,
    isEffects,
    describe,
    /* The keys a type understands, then the keys every document understands (game.md has no step). */
    keys: (type) => [...(TYPES[type] ?? TYPES[""]), ...COMMON.filter((key) => type !== "game" || key === "name")]
      .map((key) => describe(type, key)),
    types: () => Object.keys(TYPES),
    /* Functions in conditions that name something, and what kind of thing. */
    CONDITION_FUNCTIONS: { has: "item", count: "item", flag: "flag", visited: "place", at: "place", knows: "lore", unlocked: "unlock", drawn: "any" },
    /* Effects that name something, and what kind of thing. */
    EFFECT_TARGETS: {
      flag: "flag", unflag: "flag", unlock: "unlock", gain: "item", lose: "item", learn: "lore",
      go: "place", open: "place", close: "place", connect: "place", stats: "stat", set: "stat",
    },
    /* Effects whose value names documents: the checker looks each one up. */
    DOCUMENT_EFFECTS: ["go", "gain", "lose", "learn", "open", "close", "connect"],
  };
})();
