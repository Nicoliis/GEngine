/* Stored names (spec 006, research R2 and R5): what a Pull from… pin keeps under a name, and the values cards carry,
   worked out from the files every time they are asked for (Principle V: nothing is kept per game).

     read(value) -> pull | null       a header value the Pull from… pin can show, else null (it stays Advanced)
     write(pull) -> text              the command the engine reads
     list() -> [stored]               every pull of the game, with what it holds and the kinds it can draw
     candidates(pull, fromKey)        the documents (or lines) a pull can draw now
     forKind(kind, fromPath)          stored names a blank asking for one element of that kind may use
     numbers(fromPath)                number values for checks, sums and amounts ("its price", "foe's strength")
     texts(fromPath)                  what + Insert offers in a card's text
     ownValues(path)                  a card's own values: { name: value } (the Values pin's keys)

   pull: { how: "one" | "unique" | "some" | "some-unique" | "all", count, source, tags }
   stored: { name, path, key, isGame, pull, holds: "one" | "several" | "word", kinds, values, size } */
(() => {
  const { pick, norm } = Engine;
  const COMMANDS = { drawfrom: false, drawuniquefrom: true, all: null };
  const COMMON = ["name", "type", "step", "tags", "available", "id"];
  const PLAIN_NAME = /^[\p{L}\p{N}_ ./-]+$/u;
  const PLAIN_TAG = /^[\p{L}\p{N}_ -]+$/u;

  const app = () => Editor.app;
  const isGamePath = (path) => /^game\.(md|txt)$/i.test(path);
  const engineType = (path, doc) => (isGamePath(path) ? "game" : String(pick(doc.meta, "type") ?? "").toLowerCase());
  const keyOfPath = (path) => (isGamePath(path) ? Engine.START_FILE : Editor.workshop.board.keyOf(path));

  /* Keys the engine gives a meaning to on this kind of document: never a stored name nor a value of the card's. */
  const reserved = (path, doc) => new Set([
    ...Engine.schema.keys(engineType(path, doc)).map((field) => norm(field.key ?? field)),
    ...COMMON.map(norm), "title", "start",
  ]);

  /* ---------- one pull ---------- */

  const read = (value) => {
    if (typeof value !== "string" || !Engine.isCommand(value.trim())) return null;
    let command;
    try { command = Engine.parseCommand(value.trim()); } catch { return null; }
    const name = String(command.name).toLowerCase();
    if (!(name in COMMANDS)) return null;
    const args = command.args.map((arg) => String(arg).trim());
    let source = null, count = null;
    const tags = [];
    for (const [i, arg] of args.entries()) {
      if (/^tag\s*=/i.test(arg)) {
        const tag = arg.split("=").slice(1).join("=").trim();
        if (!tag || !PLAIN_TAG.test(tag)) return null;
        tags.push(tag);
      } else if (i === 0) {
        if (!PLAIN_NAME.test(arg) || /^\d+$/.test(arg)) return null;
        source = arg;
      } else if (/^\d+$/.test(arg) && i === args.length - 1) count = Number(arg);
      else return null;
    }
    if (!source && !tags.length) return null;
    if (name === "all") return count === null ? { how: "all", count: null, source, tags } : null;
    if (count !== null && count < 2) return null;
    const unique = COMMANDS[name];
    return { how: count === null ? (unique ? "unique" : "one") : (unique ? "some-unique" : "some"), count, source, tags };
  };

  const write = (pull) => {
    if (!pull || (!pull.source && !pull.tags?.length)) return null;
    const command = pull.how === "all" ? "all" : pull.how === "unique" || pull.how === "some-unique" ? "drawuniquefrom" : "drawfrom";
    const args = [...(pull.source ? [pull.source] : []), ...(pull.tags ?? []).map((tag) => `tag=${tag}`)];
    if ((pull.how === "some" || pull.how === "some-unique") && pull.count >= 2) args.push(String(pull.count));
    return `/${command}(${args.join(", ")})`;
  };

  /* The same pull, whatever the spacing: an unchanged pull keeps the text as written. */
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- what a pull can draw ---------- */

  const candidates = (pull, fromKey = null, library = app()?.library?.()) => {
    if (!library || !pull) return { bag: null, entries: [], list: false };
    const tags = (pull.tags ?? []).map(norm);
    const bag = pull.source ? library.bag(pull.source, fromKey) : library.everything(tags);
    if (!bag) return { bag: null, entries: [], list: false };
    const list = bag.entries.some((entry) => !entry.doc);
    const entries = bag.entries.filter(({ doc }) => (doc ? tags.every((tag) => doc.tags.includes(tag)) : !tags.length));
    return { bag, entries, list };
  };

  /* A card's own values: keys the engine gives no meaning to, written as a plain number or word (not a pull). */
  const ownValues = (path, doc = app()?.documents()?.get(path)) => {
    if (!doc || doc.error) return {};
    const skip = reserved(path, doc);
    const out = {};
    for (const [key, value] of Object.entries(doc.meta)) {
      if (skip.has(norm(key))) continue;
      /* A word, not a text: one line, short; anything longer stays an Advanced pin. */
      const word = typeof value === "string" && value.trim() && !value.includes("\n") && value.length <= 40 && !Engine.isCommand(value.trim()) && !value.includes("{{");
      if (typeof value === "number" || word) out[key] = value;
    }
    return out;
  };

  const describe = (name, path, doc, pull, docs, library) => {
    const key = keyOfPath(path);
    const { entries, list } = candidates(pull, key, library);
    const pathOf = (k) => library?.docs.get(k)?.path;
    const kinds = new Set();
    const shared = [];
    entries.forEach(({ doc: found }, i) => {
      if (!found) return;
      const editorDoc = docs.get(found.path);
      if (editorDoc) kinds.add(Editor.workshop.board.kindOf(found.path, editorDoc));
      const values = editorDoc ? ownValues(found.path, editorDoc) : {};
      if (i === 0) for (const [k, v] of Object.entries(values)) shared.push([k, typeof v]);
      else for (let j = shared.length - 1; j >= 0; j--) if (typeof values[shared[j][0]] !== shared[j][1]) shared.splice(j, 1);
    });
    return {
      name, path, key, isGame: isGamePath(path), pull,
      holds: list ? "word" : pull.how === "one" || pull.how === "unique" ? "one" : "several",
      kinds: [...kinds], size: entries.length,
      values: shared.map(([k, type]) => ({ name: k, number: type === "number" })),
      title: Editor.app?.titleOfDoc?.(path, doc) ?? name,
      members: entries.map(({ doc: found }) => found && pathOf(found.key)).filter(Boolean),
    };
  };

  const list = (docs = app()?.documents() ?? new Map(), library = app()?.library?.()) => {
    const out = [];
    for (const [path, doc] of docs) {
      if (doc.error) continue;
      const skip = reserved(path, doc);
      for (const [name, value] of Object.entries(doc.meta)) {
        if (skip.has(norm(name))) continue;
        const pull = read(value);
        if (pull) out.push(describe(name, path, doc, pull, docs, library));
      }
    }
    return out;
  };

  /* ---------- names to write, and words to show ---------- */

  /* How a stored name is written from a card: by its name on the game card and on its own card, and as
     "card.name" from another card. */
  const ref = (stored, fromPath) => {
    if (stored.isGame || stored.path === fromPath) return stored.name;
    return `${Editor.workshop.pins.helpers.nameFor(stored.key, app()?.library?.())}.${stored.name}`;
  };
  const label = (stored, fromPath) => (stored.isGame ? stored.name : stored.path === fromPath ? `its ${stored.name}` : `${stored.title}'s ${stored.name}`);

  const forKind = (kind, fromPath) => list().filter((stored) => stored.holds === "one" && stored.size > 0
    && stored.kinds.length > 0 && stored.kinds.every((k) => k === kind || (kind === "place" && k === "section")))
    .map((stored) => ({ stored, label: label(stored, fromPath), write: `{{${ref(stored, fromPath)}}}` }));

  /* Number values: the card's own ("its price"), then what a pulled element carries ("foe's strength"), for pulls
     read by their name alone (on the game card or on this card). */
  const numbers = (fromPath) => {
    const own = Object.entries(ownValues(fromPath)).filter(([, value]) => typeof value === "number")
      .map(([name]) => ({ label: `its ${name}`, write: name }));
    const pulled = list().filter((stored) => stored.holds === "one" && !ref(stored, fromPath).includes("."))
      .flatMap((stored) => stored.values.filter((value) => value.number)
        .map((value) => ({ label: `${label(stored, fromPath)}'s ${value.name}`, write: `${ref(stored, fromPath)}.${value.name}` })));
    return [...own, ...pulled];
  };

  /* + Insert: every stored name, the values pulled elements carry, and the card's own values. */
  const texts = (fromPath) => {
    const out = [];
    for (const stored of list()) {
      const at = ref(stored, fromPath);
      out.push({ label: label(stored, fromPath), write: `{{${at}}}`, note: stored.holds === "several" ? "a list" : "pulled" });
      if (stored.holds === "one" && !at.includes(".")) for (const value of stored.values) out.push({ label: `${label(stored, fromPath)}'s ${value.name}`, write: `{{${at}.${value.name}}}`, note: "pulled" });
    }
    for (const name of Object.keys(ownValues(fromPath))) out.push({ label: `its ${name}`, write: `{{${name}}}`, note: "its own" });
    return out;
  };

  /* A name, as a blank shows it: "{{foe}}" is the pulled foe; "price" on its own card is "its price". */
  const shown = (text, fromPath) => {
    const inner = /^\{\{\s*([^{}]+?)\s*\}\}$/.exec(String(text ?? ""))?.[1] ?? String(text ?? "");
    const found = [...numbers(fromPath), ...texts(fromPath)].find((entry) => entry.write === text || entry.write === `{{${inner}}}`);
    return found ? found.label : null;
  };

  /* Whether a written reference is given by a stored name or a value (for "not found"). */
  const known = (text, fromPath) => shown(text, fromPath) !== null;

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.stored = { read, write, same, candidates, list, ref, label, forKind, numbers, texts, shown, known, ownValues, reserved };
})();
