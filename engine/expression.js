/* Conditions and numbers written in metadata and inside {{ }}:
     might >= 3 and has(crowbar)      1d20 + wits      class.symbol
   Engine.evaluate(text, scope) needs scope.lookup(parts), scope.call(name, args), scope.dice(count, sides). */
(() => {
  const { AuthorError } = Engine;
  /* These take names, not calculations, so what is between the brackets is kept as written. */
  /* Words that join conditions. xor: exactly one side; nand: not both; nor: neither. */
  const CONNECTIVES = new Set(["and", "or", "not", "xor", "nand", "nor"]);
  Engine.CONNECTIVES = CONNECTIVES;
  const NAME_FUNCTIONS = new Set(["has", "count", "flag", "visited", "knows", "unlocked", "at", "drawn", "turn", "runs"]);
  const WORD = "[\\p{L}_][\\p{L}\\p{N}_]*(?:-[\\p{L}_][\\p{L}\\p{N}_]*)*";
  const TOKEN = new RegExp(
    `\\s*(?:(\\d*)d(\\d+)(?![\\p{L}\\p{N}])|(\\d+(?:\\.\\d+)?)|"([^"]*)"|'([^']*)'|(${WORD}(?:\\.${WORD})*)|(&&|\\|\\||[<>!=]=|[-+*/%()<>=!,]))`, "uy");
  const cache = new Map();

  function tokenize(text) {
    const tokens = [];
    let at = 0;
    while (text.slice(at).trim()) {
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(text);
      if (!m) throw new AuthorError(`Cannot read "${text}" near "${text.slice(at).trim()}"`);
      at = TOKEN.lastIndex;
      if (m[2]) tokens.push({ t: "dice", count: Number(m[1] || 1), sides: Number(m[2]) });
      else if (m[3]) tokens.push({ t: "value", value: Number(m[3]) });
      else if (m[4] !== undefined || m[5] !== undefined) tokens.push({ t: "value", value: m[4] ?? m[5] });
      else if (m[6]) {
        const word = m[6].toLowerCase();
        const open = text.slice(at).match(/^\s*\(/);
        if (open && NAME_FUNCTIONS.has(word)) {
          const close = text.indexOf(")", at);
          if (close < 0) throw new AuthorError(`Missing ")" in "${text}"`);
          tokens.push({ t: "names", name: word, args: Engine.splitTop(text.slice(at + open[0].length, close)) });
          at = close + 1;
        } else if (CONNECTIVES.has(word)) tokens.push({ t: "op", op: word });
        else if (word === "true" || word === "false") tokens.push({ t: "value", value: word === "true" });
        else tokens.push({ t: "word", word: m[6] });
      } else tokens.push({ t: "op", op: { "&&": "and", "||": "or", "!": "not", "=": "==" }[m[7]] ?? m[7] });
    }
    return tokens;
  }

  /* xor, nand and nor bind like or: loosest, left to right (spec 003). */
  const LEVELS = [["or", "xor", "nand", "nor"], ["and"], ["==", "!=", "<", ">", "<=", ">="], ["+", "-"], ["*", "/", "%"]];

  Engine.parseExpression = (text) => {
    if (cache.has(text)) return cache.get(text);
    const tokens = tokenize(text);
    let pos = 0;
    const isOp = (...ops) => tokens[pos]?.t === "op" && ops.includes(tokens[pos].op);
    const expect = (op) => { if (!isOp(op)) throw new AuthorError(`Missing "${op}" in "${text}"`); pos++; };

    function level(n) {
      if (n === LEVELS.length) return unary();
      if (n === 2 && isOp("not")) { pos++; return { t: "not", of: level(2) }; }
      let left = level(n + 1);
      while (isOp(...LEVELS[n])) left = { t: "two", op: tokens[pos++].op, left, right: level(n + 1) };
      return left;
    }
    function unary() {
      if (isOp("-")) { pos++; return { t: "minus", of: unary() }; }
      if (isOp("+")) { pos++; return unary(); }
      if (isOp("not")) { pos++; return { t: "not", of: unary() }; }
      if (isOp("(")) { pos++; const inner = level(0); expect(")"); return inner; }
      const token = tokens[pos++];
      if (!token || token.t === "op") throw new AuthorError(`"${text}" is incomplete`);
      if (token.t === "word" && isOp("(")) {
        pos++;
        const args = [];
        while (!isOp(")")) { args.push(level(0)); if (!isOp(")")) expect(","); }
        pos++;
        return { t: "call", name: token.word.toLowerCase(), args };
      }
      return token;
    }
    const tree = level(0);
    if (pos < tokens.length) throw new AuthorError(`Cannot read all of "${text}"`);
    cache.set(text, tree);
    return tree;
  };

  const MATH = { min: Math.min, max: Math.max, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round };
  const number = (value) => {
    const n = Number(value);
    if (value === "" || Number.isNaN(n)) throw new AuthorError(`"${String(value).replace(Engine.REF, "")}" is not a number`);
    return n;
  };

  Engine.evaluate = (text, scope) => {
    const run = (node) => {
      switch (node.t) {
        case "value": return node.value;
        case "word": return scope.lookup(node.word.split("."));
        case "dice": return scope.dice(node.count, node.sides);
        case "names": return scope.call(node.name, node.args);
        case "not": return !run(node.of);
        case "minus": return -number(run(node.of));
        case "call":
          if (!MATH[node.name]) throw new AuthorError(`Unknown function "${node.name}()" in "${text}"`);
          return MATH[node.name](...node.args.map((arg) => number(run(arg))));
      }
      if (node.op === "and") return run(node.left) && run(node.right);
      if (node.op === "or") return run(node.left) || run(node.right);
      if (node.op === "xor") return Boolean(run(node.left)) !== Boolean(run(node.right));
      if (node.op === "nand") return !(run(node.left) && run(node.right));
      if (node.op === "nor") return !(run(node.left) || run(node.right));
      const a = run(node.left), b = run(node.right);
      switch (node.op) {
        case "==": return scope.same(a, b);
        case "!=": return !scope.same(a, b);
        case "<": return number(a) < number(b);
        case ">": return number(a) > number(b);
        case "<=": return number(a) <= number(b);
        case ">=": return number(a) >= number(b);
        case "+": return number(a) + number(b);
        case "-": return number(a) - number(b);
        case "*": return number(a) * number(b);
        case "/": return number(b) === 0 ? 0 : number(a) / number(b);
        case "%": return number(b) === 0 ? 0 : number(a) % number(b);
      }
    };
    return run(Engine.parseExpression(text));
  };
})();
