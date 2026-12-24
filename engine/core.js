/* Shared helpers. Everything the engine exposes hangs from the global `Engine`. */
globalThis.Engine = {};

(() => {
  /* A mistake in the game's documents (not in the engine). */
  Engine.AuthorError = class extends Error {};

  /* Names are compared ignoring case, spaces, dashes and underscores:
     "WorldName", "world-name" and "world name" are the same key. */
  Engine.norm = (name) => String(name).normalize("NFC").toLowerCase().replace(/[\s_-]+/g, "");

  /* Read a key from a metadata map using the loose comparison above. */
  Engine.pick = (map, name) => {
    if (!map || typeof map !== "object") return undefined;
    const wanted = Engine.norm(name);
    for (const key of Object.keys(map)) if (Engine.norm(key) === wanted) return map[key];
    return undefined;
  };

  /* "a, b" | ["a","b"] | "a" -> list */
  Engine.toList = (value) => {
    if (value === undefined || value === null || value === "") return [];
    if (Array.isArray(value)) return value;
    if (typeof value === "string" && !value.startsWith(Engine.REF) && !Engine.isCommand(value))
      return value.split(",").map((part) => part.trim()).filter(Boolean);
    return [value];
  };

  /* A reference to a document is stored as a marked string, so it survives saving. */
  Engine.REF = "\u0001";
  Engine.isRef = (value) => typeof value === "string" && value.startsWith(Engine.REF);

  const COMMAND = /^\/([\p{L}][\p{L}\w-]*)\((.*)\)$/su;
  Engine.isCommand = (value) => typeof value === "string" && COMMAND.test(value.trim());
  Engine.parseCommand = (value) => {
    const [, name, args] = value.trim().match(COMMAND);
    return { name: Engine.norm(name), args: Engine.splitTop(args) };
  };
  Engine.hasCommand = (value) =>
    Engine.isCommand(value) ||
    (value !== null && typeof value === "object" && Object.values(value).some(Engine.hasCommand));

  /* Split on commas that are not inside brackets or a quoted item. */
  Engine.splitTop = (text) => {
    const parts = [];
    let current = "", depth = 0, quote = null;
    for (const char of text) {
      if (quote) { if (char === quote) quote = null; }
      else if ((char === '"' || char === "'") && !current.trim()) quote = char;
      else if ("([{".includes(char)) depth++;
      else if (")]}".includes(char)) depth--;
      if (char === "," && depth === 0 && !quote) { parts.push(current.trim()); current = ""; }
      else current += char;
    }
    if (current.trim() || parts.length) parts.push(current.trim());
    return parts;
  };

  Engine.hash = (text) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  };

  /* Problems found in the game's documents. Shown by elements/problems.html */
  Engine.problems = {
    list: [],
    /* at, optional: { trail } inside the document, so a tool can show the exact spot. */
    add(message, where = "", at = null) {
      if (!this.list.some((p) => p.message === message && p.where === where)) this.list.push(at ? { message, where, at } : { message, where });
    },
    clear() { this.list = []; },
  };
})();
