/* The condition tree: what a condition says, as checks, connections and groups, read from and written to the text
   the engine reads (spec 003). It is read only through Engine.parseExpression, so it cannot disagree with play.
     group   { t: "group", join: and|or|xor|nand|nor, not, items }    one connection per group
     check   { t: "check", kind, ... }                                 flag, carrying, knows, visited, at, unlocked,
                                                                       drawn, compare, remembered
     text    { t: "text", text, reason }                               kept exactly as written
   A condition is written back only when its tree changed; otherwise the original text is returned untouched. */
(() => {
  const { norm } = Engine;
  const NAMES = { flag: "flag", has: "carrying", knows: "knows", visited: "visited", at: "at", unlocked: "unlocked", drawn: "drawn" };
  const ARG_OF = { flag: "name", carrying: "item", knows: "lore", visited: "place", at: "place", unlocked: "name", drawn: "doc" };
  const FUNCTION_OF = { flag: "flag", carrying: "has", knows: "knows", visited: "visited", at: "at", unlocked: "unlocked", drawn: "drawn" };
  const JOINS = ["and", "or", "xor", "nand", "nor"];
  const ASSOCIATIVE = new Set(["and", "or", "xor"]);
  const COMPARE = { "==": "=", "!=": "!=", ">": ">", "<": "<", ">=": ">=", "<=": "<=" };
  const OPPOSITE = { "=": "!=", "!=": "=", ">": "<=", "<": ">=", ">=": "<", "<=": ">" };

  const unsupported = (reason) => Object.assign(new Error(reason), { unsupported: true });
  const group = (join = "and", items = [], not = false) => ({ t: "group", join, not, items });

  /* The kinds of check, as the condition screen lists them (with a one-line explanation each). */
  const KINDS = [
    { kind: "compare", group: "Compare numbers", label: "Compare two numbers", about: "Larger, smaller, at least, at most, equal: \"Nerve is more than 4\"" },
    { kind: "flag", group: "Flags", label: "Check a flag", about: "Something remembered, or not: \"met-peddler is remembered\"" },
    { kind: "carrying", group: "Things carried", label: "Carrying an item", about: "At least a number of an item: \"you do carry at least 2 Bread\"" },
    { kind: "knows", group: "Knowledge", label: "Knowing lore", about: "A lore entry learned, or not: \"you do know The gate\"" },
    { kind: "visited", group: "Places", label: "Has visited a place", about: "Ever been there: \"you have been to Road\"" },
    { kind: "at", group: "Places", label: "Is at a place", about: "There right now: \"you are at Market\"" },
    { kind: "unlocked", group: "Earlier runs", label: "Unlocked in an earlier run", about: "Kept from any earlier run: \"lamplighter was unlocked in an earlier run\"" },
    { kind: "drawn", group: "This run", label: "Drawn into this run", about: "A document took part in this run: \"Old marker is in this run\"" },
    { kind: "remembered", group: "Remembered values", label: "A remembered value is…", about: "A value kept earlier is, or is not, something: \"origin is Smith\"" },
  ];
  const OPERATORS = [
    { op: ">", label: "larger than" }, { op: "<", label: "smaller than" }, { op: ">=", label: "at least" },
    { op: "<=", label: "at most" }, { op: "=", label: "equal to" }, { op: "!=", label: "not equal to" },
  ];
  const CONNECTIONS = [
    { join: "and", label: "and", about: "both are true: \"Coin is at least 2 and you carry Pass\"" },
    { join: "or", label: "or", about: "at least one is true: \"you carry Pass or you know The gate\"" },
    { join: "xor", label: "xor", about: "exactly one is true, not both" },
    { join: "nand", label: "nand", about: "not both are true (one, or neither)" },
    { join: "nor", label: "nor", about: "neither is true" },
  ];

  /* A word that names a stat of this game (stats are compared by their file name, loosely). */
  const isStat = (word) => {
    const stats = Editor.refs?.entities?.("stat") ?? [];
    return stats.some((stat) => norm(stat.name.split("/").pop()) === norm(word));
  };

  /* ---------- reading ---------- */

  const side = (node) => {
    if (node.t === "value" && typeof node.value === "number") return { t: "number", value: node.value };
    if (node.t === "minus" && node.of.t === "value" && typeof node.of.value === "number") return { t: "number", value: -node.of.value };
    if (node.t === "word") return node.word.includes(".") || !isStat(node.word) ? { t: "remembered", name: node.word } : { t: "stat", name: node.word };
    if (node.t === "dice") return { t: "dice", count: node.count, sides: node.sides };
    if (node.t === "names" && node.name === "count" && node.args.length === 1) return { t: "count", item: node.args[0] };
    if (node.t === "names" && node.name === "turn") return { t: "turn" };
    if (node.t === "names" && node.name === "runs") return { t: "runs" };
    return { t: "calc", tree: Editor.calculation.fromNode(node) };
  };

  const check = (node, not) => {
    if (node.t === "names") {
      const kind = NAMES[node.name];
      if (!kind) throw unsupported(`"${node.name}()" is not a check the screens offer`);
      const [arg = "", count] = node.args;
      if (!arg || arg.includes("{{")) throw unsupported("its name is decided during play");
      const result = { t: "check", kind, [ARG_OF[kind]]: arg, not };
      if (kind === "carrying") {
        if (count !== undefined && !/^[1-9]\d*$/.test(count)) throw unsupported("the count it asks for is not a plain number");
        result.count = count === undefined ? 1 : Number(count);
      } else if (node.args.length > 1) throw unsupported(`"${node.name}()" is given more than one name`);
      return result;
    }
    if (node.t === "two" && COMPARE[node.op]) {
      const op = not ? OPPOSITE[COMPARE[node.op]] : COMPARE[node.op];
      const remembered = (op === "=" || op === "!=") && node.left.t === "word" && !isStat(node.left.word)
        && (node.right.t === "word" || (node.right.t === "value" && typeof node.right.value === "string"));
      if (remembered) return { t: "check", kind: "remembered", name: node.left.word, op, value: node.right.t === "word" ? node.right.word : node.right.value, quoted: node.right.t !== "word" };
      return { t: "check", kind: "compare", op, left: side(node.left), right: side(node.right) };
    }
    throw unsupported("part of it is not a check the screens offer");
  };

  const fromNode = (node) => {
    if (node.t === "two" && JOINS.includes(node.op)) {
      const op = node.op;
      const items = [];
      const collect = (part) => {
        if (ASSOCIATIVE.has(op) && part.t === "two" && part.op === op) { collect(part.left); collect(part.right); }
        else items.push(fromNode(part));
      };
      if (ASSOCIATIVE.has(op)) collect(node);
      else items.push(fromNode(node.left), fromNode(node.right));
      return group(op, items);
    }
    if (node.t === "not") {
      const inner = node.of;
      if (inner.t === "two" && JOINS.includes(inner.op)) { const g = fromNode(inner); g.not = !g.not; return g; }
      if (inner.t === "not") throw unsupported("it says \"not not\"");
      return check(inner, true);
    }
    return check(node, false);
  };

  const read = (text) => {
    if (text === undefined || text === null || String(text).trim() === "") return group();
    if (typeof text !== "string") return { t: "text", text: String(text), reason: "This is not a condition the screens can read." };
    let tree;
    try { tree = Engine.parseExpression(text); }
    catch (error) { return { t: "text", text, reason: `This condition cannot be read: ${error.message}` }; }
    try {
      const node = fromNode(tree);
      return node.t === "group" ? node : group("and", [node]);
    } catch (error) {
      if (!error.unsupported) throw error;
      return { t: "text", text, reason: `Shown as text: ${error.message}.` };
    }
  };

  /* ---------- writing ---------- */

  const sideText = (s) => {
    switch (s.t) {
      case "number": return String(s.value);
      case "stat": case "remembered": return s.name;
      case "count": return `count(${s.item})`;
      case "turn": return "turn()";
      case "runs": return "runs()";
      case "dice": return `${s.count}d${s.sides}`;
      case "calc": return Editor.calculation.write(s.tree);
    }
    return "";
  };
  const checkText = (c) => {
    if (c.kind === "compare") return `${sideText(c.left)} ${c.op} ${sideText(c.right)}`;
    if (c.kind === "remembered") return `${c.name} ${c.op} ${c.quoted ? JSON.stringify(c.value) : c.value}`;
    const arg = c[ARG_OF[c.kind]];
    const call = `${FUNCTION_OF[c.kind]}(${arg}${c.kind === "carrying" && Number(c.count) > 1 ? `, ${c.count}` : ""})`;
    return c.not ? `not ${call}` : call;
  };
  const itemText = (item) => (item.t === "group" ? groupText(item, false) : checkText(item));
  const groupText = (g, root) => {
    const parts = g.items.map(itemText).filter(Boolean);
    if (!parts.length) return "";
    const body = parts.join(` ${g.join} `);
    if (g.not) return `not (${body})`;
    return !root && parts.length > 1 ? `(${body})` : body;
  };

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* tree -> text; the original text when the tree did not change; undefined for an empty condition. */
  const write = (tree, original) => {
    if (original !== undefined && same(read(original), tree)) return original;
    if (tree.t === "text") return tree.text;
    return groupText(tree, true) || undefined;
  };

  /* ---------- changing the shape ---------- */

  /* Rebuild a group from its flat sequence with the engine's precedence: "and" first, the rest left to right. */
  const rebuild = (items, ops, not) => {
    const terms = [items[0]], rest = [];
    for (let i = 0; i < ops.length; i++) {
      if (ops[i] === "and") {
        const last = terms[terms.length - 1];
        if (last.t === "group" && last.made && last.join === "and") last.items.push(items[i + 1]);
        else terms[terms.length - 1] = Object.assign(group("and", [last, items[i + 1]]), { made: true });
      } else { rest.push(ops[i]); terms.push(items[i + 1]); }
    }
    let result = terms[0];
    rest.forEach((op, i) => {
      if (result.t === "group" && result.made && result.join === op && ASSOCIATIVE.has(op)) result.items.push(terms[i + 1]);
      else result = Object.assign(group(op, [result, terms[i + 1]]), { made: true });
    });
    /* A made group takes in a plain group of the same associative connection: (a and b) and c is a and b and c. */
    const clean = (node) => {
      if (node.t !== "group") return node;
      if (node.made && ASSOCIATIVE.has(node.join))
        node.items = node.items.flatMap((item) => (item.t === "group" && !item.not && item.join === node.join ? item.items : [item]));
      delete node.made;
      node.items.forEach(clean);
      return node;
    };
    if (result.t !== "group") result = group("and", [result]);
    clean(result);
    result.not = Boolean(not) !== Boolean(result.not);
    return result;
  };

  /* The connection between items index and index+1 becomes "join"; the group is restructured to match. */
  const connect = (g, index, join) => {
    const ops = g.items.slice(1).map(() => g.join);
    if (ops[index] === join) return g;
    ops[index] = join;
    return rebuild(g.items, ops, g.not);
  };
  /* "Group with the next one" */
  const wrap = (g, index) => {
    if (index >= g.items.length - 1) return g;
    const items = [...g.items];
    items.splice(index, 2, group(g.join === "nand" || g.join === "nor" ? "and" : g.join, [g.items[index], g.items[index + 1]]));
    return { ...g, items };
  };
  /* "Ungroup": the group's items join this level. */
  const unwrap = (g, index) => {
    const child = g.items[index];
    if (child?.t !== "group") return g;
    const items = [...g.items];
    items.splice(index, 1, ...child.items);
    return { ...g, items };
  };
  const setting = (g, name) => ({ ...g, join: name === "any" || name === "none" ? "or" : "and", not: name === "none" || name === "notAll" });
  const settingOf = (g) => (g.join === "and" ? (g.not ? "notAll" : "all") : g.join === "or" ? (g.not ? "none" : "any") : null);

  /* The tree's own meaning: leafTruth(check) says whether a check is true (its "not" already applied). */
  const evaluate = (tree, leafTruth) => {
    if (tree.t === "check") return Boolean(leafTruth(tree));
    if (tree.t !== "group") return false;
    const values = tree.items.map((item) => evaluate(item, leafTruth));
    if (!values.length) return !tree.not;
    let result = values[0];
    for (const v of values.slice(1)) {
      if (tree.join === "and") result = result && v;
      else if (tree.join === "or") result = result || v;
      else if (tree.join === "xor") result = result !== v;
      else if (tree.join === "nand") result = !(result && v);
      else if (tree.join === "nor") result = !(result || v);
    }
    return tree.not ? !result : result;
  };

  const empty = (tree) => tree.t === "group" && !tree.items.length;

  Editor.condition = {
    KINDS, OPERATORS, CONNECTIONS, JOINS,
    read, write, fromNode, connect, wrap, unwrap, setting, settingOf, evaluate, empty, group,
    sideText, checkText,
    sentence: (tree) => Editor.words.conditionTree(tree),
  };
})();
