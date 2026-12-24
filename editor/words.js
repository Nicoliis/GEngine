/* Plain words for conditions and effects, so an author can read what a line does:
     nerve >= 2 and not flag(lamp-lit)   ->  "Nerve is at least 2 and *lamp-lit* is not remembered"
     stats: { food: -1d4 }               ->  "Take away 1d4 from Food"
   Conditions are phrased from Engine.parseExpression's tree, so the words follow what the engine evaluates.
   Anything it cannot phrase is shown as written. */
(() => {
  const { norm, toList } = Engine;
  const COMPARE = { ">=": "is at least", "<=": "is at most", ">": "is more than", "<": "is less than", "==": "is", "!=": "is not" };
  const KIND = { has: "item", count: "item", visited: "place", at: "place", knows: "lore", drawn: "place" };

  const pretty = (text) => { const words = String(text).replace(/[-_]+/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };
  const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const nameOf = (kind, name) => Editor.refs?.entity(kind, name)?.display ?? pretty(String(name).split("/").pop());
  const statName = (name) => Editor.refs?.entity("stat", name)?.display
    ?? Editor.refs?.entities("stat").find((stat) => norm(stat.name.split("/").pop()) === norm(name))?.display ?? pretty(name);

  /* A value written in an effect: a number, dice, a /command( ) or a name. */
  const thing = (value, kind = "place") => {
    if (Engine.isCommand(value)) {
      const { name, args } = Engine.parseCommand(value);
      const bag = args[0] ?? "";
      if (name === "drawfrom") return `one drawn from ${bag}`;
      if (name === "drawuniquefrom") return `one drawn from ${bag}, never twice`;
      if (name === "all") return `everything in ${bag}`;
      if (name === "roll" || name === "calc") return `a roll of ${args.join(", ")}`;
      if (name === "doc") return nameOf(kind, bag);
      return String(value);
    }
    if (typeof value === "string" && value.includes("{{")) return `${value} (decided during play)`;
    return typeof value === "number" ? String(value) : nameOf(kind, value);
  };

  const phrase = (node) => {
    switch (node.t) {
      case "value": return typeof node.value === "string" ? `"${node.value}"` : String(node.value);
      case "word": {
        const [head, ...rest] = node.word.split(".");
        return rest.length ? node.word : Editor.refs?.entities("stat").some((s) => norm(s.name.split("/").pop()) === norm(head)) ? statName(head) : node.word;
      }
      case "dice": return `${node.count}d${node.sides}`;
      case "names": return asked(node, false);
      case "not": return node.of.t === "names" ? asked(node.of, true) : `not (${phrase(node.of)})`;
      case "minus": return `-${phrase(node.of)}`;
      case "call": return `${node.name}(${node.args.map(phrase).join(", ")})`;
    }
    if (node.op === "and" || node.op === "or") return `${phrase(node.left)} ${node.op} ${phrase(node.right)}`;
    if (COMPARE[node.op]) return `${phrase(node.left)} ${COMPARE[node.op]} ${phrase(node.right)}`;
    return `${phrase(node.left)} ${node.op} ${phrase(node.right)}`;
  };

  /* has(x), flag(x)... with "not" folded in */
  const asked = ({ name, args }, negative) => {
    const what = args[0] ?? "";
    const thingName = KIND[name] ? nameOf(KIND[name], what) : what;
    const no = negative ? " not" : "";
    switch (name) {
      case "flag": return `*${what}* is${no} remembered`;
      case "has": return args[1] === undefined ? `you do${no} carry ${thingName}` : `you do${no} carry at least ${args[1]} ${thingName}`;
      case "count": return `${negative ? "no " : ""}how many ${thingName} you carry`;
      case "visited": return `you have${no} been to ${thingName}`;
      case "at": return `you are${no} at ${thingName}`;
      case "knows": return `you do${no} know ${thingName}`;
      case "unlocked": return `*${what}* was${no} unlocked in an earlier run`;
      case "drawn": return `${thingName} is${no} in this run`;
      case "turn": return negative ? "no turns yet" : "the turn number";
      case "runs": return negative ? "no earlier runs" : "the number of runs";
    }
    return `${negative ? "not " : ""}${name}(${args.join(", ")})`;
  };

  const amount = (value) => String(value).trim();
  const stat = (name, value, replace) => {
    const label = statName(name);
    if (replace) return `Set ${label} to ${amount(value)}`;
    const text = amount(value);
    if (typeof value === "number") return value < 0 ? `Take away ${-value} from ${label}` : `Add ${value} to ${label}`;
    return text.startsWith("-") ? `Take away ${text.slice(1).trim()} from ${label}` : `Add ${text.replace(/^\+/, "").trim()} to ${label}`;
  };
  const items = (value, verb) => {
    if (value && typeof value === "object" && !Array.isArray(value))
      return Object.entries(value).map(([name, n]) => `${verb} ${n} ${nameOf("item", name)}`).join("; ");
    return `${verb} ${toList(value).map((name) => thing(name, "item")).join(", ")}`;
  };
  const short = (text, size = 70) => { const flat = String(text).replace(/\s+/g, " ").trim(); return flat.length > size ? flat.slice(0, size - 1) + "…" : flat; };

  Editor.words = {
    /* The same words as page content: *name* becomes an italic name. */
    node: (text) => {
      const fragment = document.createDocumentFragment();
      String(text).split(/\*([^*]+)\*/).forEach((part, i) => fragment.append(i % 2 ? Object.assign(document.createElement("em"), { textContent: part }) : part));
      return fragment;
    },
    condition: (text) => {
      if (typeof text !== "string" || !text.trim()) return "Always";
      try { return capital(phrase(Engine.parseExpression(text))); }
      catch { return text; }
    },
    effect: (verb, value) => {
      switch (norm(verb)) {
        case "say": return `Say: "${short(value)}"`;
        case "stats": return value && typeof value === "object" ? Object.entries(value).map(([n, v]) => stat(n, v, false)).join("; ") : `Change ${value}`;
        case "set": return value && typeof value === "object" ? Object.entries(value).map(([n, v]) => stat(n, v, true)).join("; ") : `Set ${value}`;
        case "gain": return items(value, "Give");
        case "lose": return items(value, "Take");
        case "learn": return `Teach ${toList(value).map((name) => thing(name, "lore")).join(", ")}`;
        case "go": return `Go to ${toList(value).map((name) => thing(name)).join(", ")}`;
        case "flag": return `Remember: ${toList(value).join(", ")}`;
        case "unflag": return `Forget: ${toList(value).join(", ")}`;
        case "unlock": return `Remember forever: ${toList(value).join(", ")}`;
        case "let": return value && typeof value === "object" ? `Keep ${Object.entries(value).map(([n, v]) => `${n} = ${thing(v)}`).join(", ")}` : "Keep a value";
        case "return": return "Leave the scene";
        case "open": return `Unlock the way to ${toList(value).map((name) => thing(name)).join(", ")}`;
        case "close": return `Block the way to ${toList(value).map((name) => thing(name)).join(", ")}`;
        case "connect": return `Connect ${toList(value).map((name) => thing(name)).join(" and ")}`;
        case "end": return `End the story${value && typeof value === "object" ? `: ${Engine.pick(value, "title") ?? ""}` : ""}`;
      }
      return `${verb}: ${short(JSON.stringify(value))}`;
    },
  };
})();
