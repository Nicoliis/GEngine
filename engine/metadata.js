/* Turns the text of one document into { meta, body }.
   The metadata block is a practical subset of YAML: nested maps, lists, [a, b], {a: b},
   quoted text, and | or > for long text. */
(() => {
  const { AuthorError, splitTop } = Engine;
  const MAP_LINE = /^("[^"]+"|[^\s:"'\[{][^:]*?)\s*:(?:\s+(.*))?$/su;
  const ITEM_KEY = /^("[^"]+"|[^\s:"'\[{\/][^\s:]*)\s*:(\s|$)/u;
  const isItem = (text) => /^-(\s|$)/.test(text);

  Engine.parseDocument = (raw) => {
    const lines = raw.replace(/^\uFEFF/, "").normalize("NFC").replace(/\r\n?/g, "\n").split("\n");
    if (lines[0].trim() !== "---") return { meta: {}, body: lines.join("\n").trim() };
    const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---");
    if (end < 0) throw new AuthorError("The metadata block opens with --- but never closes with ---");
    return { meta: parseMeta(lines.slice(1, end)), body: lines.slice(end + 1).join("\n").trim() };
  };

  function parseMeta(lines) {
    let pos = 0;
    const fail = (message) => { throw new AuthorError(`Line ${Math.min(pos, lines.length - 1) + 2}: ${message}`); };
    const indentOf = (line) => line.match(/^ */)[0].length;
    const isBlank = (line) => !line.trim() || /^\s*#(\s|$)/.test(line);
    const skip = () => {
      while (pos < lines.length && isBlank(lines[pos])) pos++;
      if (pos < lines.length && /^ *\t/.test(lines[pos])) fail("use spaces, not tabs, to indent");
      return pos < lines.length;
    };

    function block(indent) {
      return isItem(lines[pos].trim()) ? list(indent) : map(indent);
    }

    function map(indent) {
      const result = {};
      while (skip() && indentOf(lines[pos]) === indent && !isItem(lines[pos].trim())) {
        const match = lines[pos].trim().match(MAP_LINE);
        if (!match) fail(`expected "name: value" but found "${lines[pos].trim()}"`);
        const key = match[1].replace(/^"|"$/g, "");
        if (Object.hasOwn(result, key)) fail(`"${key}" appears twice`);
        const text = stripComment(match[2] ?? "");
        pos++;
        let value;
        if (text) value = scalar(text, indent);
        else if (skip() && indentOf(lines[pos]) > indent) value = block(indentOf(lines[pos]));
        else if (pos < lines.length && indentOf(lines[pos]) === indent && isItem(lines[pos].trim())) value = list(indent);
        else value = "";
        Object.defineProperty(result, key, { value, enumerable: true, configurable: true, writable: true });
      }
      if (pos < lines.length && indentOf(lines[pos]) > indent) fail("this line is indented more than expected");
      return result;
    }

    function list(indent) {
      const result = [];
      while (skip() && indentOf(lines[pos]) === indent && isItem(lines[pos].trim())) {
        const line = lines[pos];
        const inner = line.slice(indent + 1);
        const text = inner.trim();
        const innerIndent = indent + 1 + indentOf(inner);
        if (!text) {
          pos++;
          result.push(skip() && indentOf(lines[pos]) > indent ? block(indentOf(lines[pos])) : "");
        } else if (ITEM_KEY.test(text) || isItem(text)) {
          lines[pos] = " ".repeat(innerIndent) + text;
          result.push(block(innerIndent));
        } else {
          pos++;
          result.push(scalar(stripComment(text), indent));
        }
      }
      if (pos < lines.length && indentOf(lines[pos]) > indent) fail("this line is indented more than expected");
      return result;
    }

    function scalar(text, indent) {
      if (/^[|>][+-]?$/.test(text)) return longText(text[0], indent);
      while (skip() && indentOf(lines[pos]) > indent) {
        const more = lines[pos].trim();
        if (ITEM_KEY.test(more) || isItem(more)) fail("this line is indented more than expected");
        text += " " + stripComment(more);
        pos++;
      }
      return inline(text);
    }

    function longText(style, indent) {
      const taken = [];
      while (pos < lines.length && (!lines[pos].trim() || indentOf(lines[pos]) > indent)) taken.push(lines[pos++]);
      const base = indentOf(taken.find((line) => line.trim()) ?? "");
      const text = taken.map((line) => line.slice(base)).join("\n").trimEnd();
      return style === "|" ? text : text.replace(/([^\n])\n(?=[^\n])/g, "$1 ");
    }

    function inline(text) {
      if (text.startsWith('"')) {
        try { return JSON.parse(text); } catch { fail(`check the quotes in ${text}`); }
      }
      if (text.length > 1 && text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1).replace(/''/g, "'");
      if (/^\[(?!\[)[\s\S]*\]$/.test(text)) return splitTop(text.slice(1, -1)).filter(Boolean).map(inline);
      if (/^\{(?!\{)[\s\S]*\}$/.test(text)) {
        const result = {};
        for (const pair of splitTop(text.slice(1, -1)).filter(Boolean)) {
          const match = pair.match(MAP_LINE);
          if (!match) fail(`expected "name: value" inside { } but found "${pair}"`);
          result[match[1].replace(/^"|"$/g, "")] = inline((match[2] ?? "").trim());
        }
        return result;
      }
      if (/^[+-]?(0|[1-9]\d*)(\.\d+)?$/.test(text)) return Number(text);
      if (text === "true") return true;
      if (text === "false") return false;
      return text;
    }

    if (!skip()) return {};
    if (isItem(lines[pos].trim())) fail('the metadata must start with "name: value"');
    const result = map(indentOf(lines[pos]));
    if (skip()) fail("this line does not line up with the ones above it");
    return result;
  }

  /* A comment is "# " after a space, so colours such as #aabbcc are safe. */
  function stripComment(text) {
    if (/^["']/.test(text)) {
      const close = text.match(/^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s+#\s.*$/s);
      return close ? close[1] : text.trim();
    }
    return text.replace(/(^|\s)#\s.*$/s, "").trim();
  }
})();
