/* The opposite of engine/metadata.js: turns values back into the text of a document.
   Every piece is read again with the engine's own parser, so what is written means what was edited. */
(() => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const reads = (lines, value) => {
    try { return same(Engine.parseDocument(`---\n${lines.join("\n")}\n---`).meta.k, value); }
    catch { return false; }
  };
  const isMap = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const isSimple = (value) => value === null || typeof value !== "object";
  const pad = (lines) => lines.map((line) => (line ? "  " + line : ""));
  const key = (name) => (/^[\p{L}_][\p{L}\p{N}_ -]*$/u.test(name) ? name : JSON.stringify(name));

  const scalar = (value) => {
    if (typeof value !== "string") return String(value ?? '""');
    return value && !value.includes("\n") && reads([`k: ${value}`], value) ? value : JSON.stringify(value);
  };
  /* Inside [ ] or { } a comma would split the text. */
  const flowScalar = (value) => {
    const text = scalar(value);
    return typeof value === "string" && /[,[\]{}]/.test(value) ? JSON.stringify(value) : text;
  };

  /* [a, b] and { nerve: 1 }, when short and they read back the same. */
  const flow = (value) => {
    let text = null;
    if (Array.isArray(value) && value.every(isSimple)) text = `[${value.map(flowScalar).join(", ")}]`;
    else if (isMap(value) && Object.values(value).every((item) => typeof item === "number" || typeof item === "boolean"))
      text = `{ ${Object.entries(value).map(([name, item]) => `${key(name)}: ${item}`).join(", ")} }`;
    return text && text.length <= 80 && reads([`k: ${text}`], value) ? text : null;
  };

  /* "name: value" -> lines */
  const entry = (name, value) => {
    if (typeof value === "string" && value.includes("\n")) {
      const block = pad(value.split("\n"));
      if (reads(["k: |", ...block], value)) return [`${key(name)}: |`, ...block];
    }
    if (isSimple(value)) return [`${key(name)}: ${scalar(value)}`];
    const short = flow(value);
    if (short) return [`${key(name)}: ${short}`];
    return [`${key(name)}:`, ...pad(node(value))];
  };

  const node = (value) => {
    if (isMap(value)) return Object.entries(value).flatMap(([name, item]) => entry(name, item));
    return value.flatMap((item) => {
      if (isSimple(item)) return [`- ${scalar(item)}`];
      const lines = node(item);
      return [`- ${lines[0] ?? '""'}`, ...pad(lines.slice(1))];
    });
  };

  Editor.writeMeta = (meta) => node(meta).join("\n");

  /* A value on its own, for the boxes that show metadata as text. */
  Editor.writeValue = (value) => {
    if (value === undefined || value === "") return "";
    if (isSimple(value)) return scalar(value);
    return flow(value) ?? node(value).join("\n");
  };
  Editor.readValue = (text) => {
    if (!text.trim()) return undefined;
    const lines = text.replace(/\s+$/, "").split("\n");
    const block = lines.length > 1 || /^\s*-(\s|$)/.test(lines[0]) || /^[\p{L}_][\p{L}\p{N}_ -]*:(\s|$)/u.test(lines[0]);
    return Engine.parseDocument(`---\n${block ? ["k:", ...pad(lines)].join("\n") : `k: ${lines[0].trim()}`}\n---`).meta.k;
  };

  /* A whole document. The header is kept exactly as it was (comments too) unless a value changed. */
  Editor.writeDocument = (doc) => {
    let head = doc.head;
    if (!same(doc.meta, doc.original)) head = Object.keys(doc.meta).length ? `---\n${Editor.writeMeta(doc.meta)}\n---` : "";
    const body = doc.body.trim();
    const text = [head, body].filter(Boolean).join(doc.gap ? "\n\n" : "\n") + "\n";
    return doc.crlf ? text.replace(/\n/g, "\r\n") : text;
  };

  Editor.readDocument = (text) => {
    const plain = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const lines = plain.split("\n");
    const end = lines[0].trim() === "---" ? lines.findIndex((line, i) => i > 0 && line.trim() === "---") : -1;
    const head = end < 0 ? "" : lines.slice(0, end + 1).join("\n");
    const gap = end >= 0 && lines[end + 1]?.trim() === "";
    try {
      const { meta, body } = Engine.parseDocument(plain);
      return { meta, original: structuredClone(meta), head, gap, body, crlf: text.includes("\r\n"), error: "" };
    } catch (error) {
      if (!(error instanceof Engine.AuthorError)) throw error;
      return { meta: {}, original: {}, head: "", body: plain, crlf: text.includes("\r\n"), error: error.message };
    }
  };
})();
