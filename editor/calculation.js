/* The calculation tree: an amount built from values and arithmetic, read from and written to the text the engine
   reads (spec 003). Read only through Engine.parseExpression.
     group  { t: "group", op: + - * / %, items }     brackets are nested groups
     value  number | stat | dice | count | turn | runs | remembered
     text   { t: "text", text, reason }              kept exactly as written
   An amount is written back only when its tree changed. */
(() => {
  const { norm } = Engine;
  const OPS = ["+", "-", "*", "/", "%"];
  const PRECEDENCE = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2 };
  const ASSOCIATIVE = new Set(["+", "*"]);
  const OP_WORDS = { "+": "plus", "-": "minus", "*": "times", "/": "divided by", "%": "remainder after dividing by" };
  const unsupported = (reason) => Object.assign(new Error(reason), { unsupported: true });
  const isStat = (word) => (Editor.refs?.entities?.("stat") ?? []).some((stat) => norm(stat.name.split("/").pop()) === norm(word));

  const value = (node) => {
    if (node.t === "value" && typeof node.value === "number") return { t: "number", value: node.value };
    if (node.t === "minus" && node.of.t === "value" && typeof node.of.value === "number") return { t: "number", value: -node.of.value };
    if (node.t === "word") return node.word.includes(".") || !isStat(node.word) ? { t: "remembered", name: node.word } : { t: "stat", name: node.word };
    if (node.t === "dice") return { t: "dice", count: node.count, sides: node.sides };
    if (node.t === "names" && node.name === "count" && node.args.length === 1) return { t: "count", item: node.args[0] };
    if (node.t === "names" && node.name === "turn") return { t: "turn" };
    if (node.t === "names" && node.name === "runs") return { t: "runs" };
    if (node.t === "call") throw unsupported(`it uses ${node.name}(), which the screens do not offer`);
    throw unsupported("part of it is not a value the screens offer");
  };

  /* A parsed expression -> group (throws an "unsupported" error for anything else). */
  const fromNode = (node) => {
    if (node.t === "two" && OPS.includes(node.op)) {
      const op = node.op;
      const items = [];
      const collect = (part, isLeft) => {
        const flatten = part.t === "two" && part.op === op && (ASSOCIATIVE.has(op) || isLeft);
        if (flatten) { collect(part.left, true); collect(part.right, false); }
        else items.push(part.t === "two" && OPS.includes(part.op) ? fromNode(part) : value(part));
      };
      collect(node, true);
      return { t: "group", op, items };
    }
    return { t: "group", op: "+", items: [value(node)] };
  };

  const read = (text) => {
    if (typeof text === "number") return { t: "group", op: "+", items: [{ t: "number", value: text }] };
    if (text === undefined || text === null || String(text).trim() === "") return { t: "group", op: "+", items: [] };
    let tree;
    try { tree = Engine.parseExpression(String(text)); }
    catch (error) { return { t: "text", text: String(text), reason: `This amount cannot be read: ${error.message}` }; }
    try { return fromNode(tree); }
    catch (error) {
      if (!error.unsupported) throw error;
      return { t: "text", text: String(text), reason: `Shown as text: ${error.message}.` };
    }
  };

  const valueText = (v) => {
    switch (v.t) {
      case "number": return String(v.value);
      case "stat": case "remembered": return v.name;
      case "dice": return `${v.count}d${v.sides}`;
      case "count": return `count(${v.item})`;
      case "turn": return "turn()";
      case "runs": return "runs()";
    }
    return "";
  };
  /* Brackets only where the engine would read it differently without them. */
  const groupText = (g) => g.items.map((item, i) => {
    if (item.t !== "group") return valueText(item);
    const inner = groupText(item);
    if (item.items.length < 2) return inner;
    const needs = PRECEDENCE[item.op] < PRECEDENCE[g.op] || (PRECEDENCE[item.op] === PRECEDENCE[g.op] && i > 0);
    return needs ? `(${inner})` : inner;
  }).join(` ${g.op} `);

  const write = (tree, original) => {
    if (original !== undefined && JSON.stringify(read(original)) === JSON.stringify(tree)) return original;
    if (tree.t === "text") return tree.text;
    const text = groupText(tree);
    return text === "" ? undefined : text;
  };

  /* The tree's own value: valueOf(value) gives each value's number. */
  const evaluate = (tree, valueOf) => {
    if (tree.t !== "group") return Number(valueOf(tree));
    const values = tree.items.map((item) => (item.t === "group" ? evaluate(item, valueOf) : Number(valueOf(item))));
    if (!values.length) return 0;
    return values.slice(1).reduce((a, b) => {
      switch (tree.op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*": return a * b;
        case "/": return b === 0 ? 0 : a / b;
        case "%": return b === 0 ? 0 : a % b;
      }
      return a;
    }, values[0]);
  };

  /* A plain number (or nothing): what number fields edit inline. */
  const plainNumber = (tree) => tree.t === "group" && tree.items.length === 1 && tree.items[0].t === "number";

  Editor.calculation = {
    OPS, OP_WORDS, read, write, fromNode, evaluate, valueText, plainNumber,
    sentence: (tree) => Editor.words.calculationTree(tree),
  };
})();
