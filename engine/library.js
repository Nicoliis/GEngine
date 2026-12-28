/* The library is every document of the loaded game, exactly as written.
   It answers "which document is this name?" and "what is inside this bag?". */
(() => {
  const { AuthorError, problems, pick, norm } = Engine;

  /* A weighted table as leaves { value, doc, weight, nothing } (spec 007), shared by the run (which draws by them) and
     the editor (which shows the chances): an element row gives its weight; a tag row shares it equally among the
     elements carrying the tag that are available; a table row spreads it over that table's own leaves, by their
     chances; a nothing row is a leaf with no document. Leaves of one element add up, in the order rows first reach
     them. A table reaching itself counts for nothing there (the checker names it). */
  Engine.tableLeaves = (library, bag, available = () => true, seen = []) => {
    const leaves = new Map();
    const add = (key, value, doc, weight) => {
      if (!(weight > 0)) return;
      const leaf = leaves.get(key);
      if (leaf) leaf.weight += weight; else leaves.set(key, { value, doc, weight, nothing: !doc });
    };
    for (const row of bag.table) {
      const weight = Number(row.weight);
      if (!Number.isFinite(weight) || weight <= 0) continue;
      if (row.nothing) add("#nothing", "", null, weight);
      else if (row.pick !== undefined) {
        const doc = library.find(String(row.pick), bag.key);
        if (doc && available(doc)) add(doc.key, Engine.REF + doc.key, doc, weight);
      } else if (row.tag !== undefined) {
        const tag = norm(String(row.tag));
        const carriers = [...library.docs.values()].filter((doc) => doc.key !== Engine.START_FILE && !doc.isIndex && doc.tags.includes(tag) && available(doc));
        for (const doc of carriers) add(doc.key, Engine.REF + doc.key, doc, weight / carriers.length);
      } else if (row.table !== undefined) {
        const inner = library.find(String(row.table), bag.key);
        if (!inner || inner.type !== "table" || inner.key === bag.key || seen.includes(inner.key)) continue;
        const innerLeaves = Engine.tableLeaves(library, library.tableBag(inner), available, [...seen, bag.key]);
        const total = innerLeaves.reduce((sum, leaf) => sum + leaf.weight, 0);
        for (const leaf of innerLeaves) add(leaf.doc ? leaf.doc.key : "#nothing", leaf.value, leaf.doc, (weight * leaf.weight) / total);
      }
    }
    return [...leaves.values()];
  };

  /* The rows of a weighted table (spec 007), as written: { pick | tag | table | nothing, weight, raw }. A row that is
     none of the four forms keeps only its raw value (the checker names it). A missing weight is 1. */
  Engine.tableRows = (doc) => {
    const list = pick(doc.meta, "entries");
    return (Array.isArray(list) ? list : []).map((raw) => {
      const isMap = raw && typeof raw === "object" && !Array.isArray(raw);
      const field = (name) => (isMap ? pick(raw, name) : undefined);
      const weight = field("weight") === undefined ? 1 : field("weight");
      const row = { raw, weight };
      if (field("pick") !== undefined) row.pick = field("pick");
      else if (field("tag") !== undefined) row.tag = field("tag");
      else if (field("table") !== undefined) row.table = field("table");
      else if (field("nothing") === true) row.nothing = true;
      return row;
    });
  };
  const parentOf = (path) => path.split("/").slice(0, -1).join("/");

  Engine.START_FILE = "game";

  Engine.Library = class {
    constructor(files) {
      const start = files
        .map((file) => file.path)
        .filter((path) => /(^|\/)game\.md$/i.test(path))
        .sort((a, b) => a.split("/").length - b.split("/").length)[0];
      if (!start) throw new AuthorError("There is no game.md in here. Every game starts from a file with that name.");

      const root = start.slice(0, -"game.md".length);
      this.files = files.filter((file) => file.path.startsWith(root)).sort((a, b) => (a.path < b.path ? -1 : 1));
      this.hash = Engine.hash(this.files.map((file) => file.path + "\n" + file.text).join("\n"));
      this.docs = new Map();
      this.folders = new Set();
      for (const file of this.files) this.addFile(file.path.slice(root.length), file.text);

      const byId = new Map();
      for (const doc of this.docs.values()) byId.set(doc.id, [...(byId.get(doc.id) ?? []), doc]);
      this.byId = byId;
      this.game = this.docs.get(Engine.START_FILE);
      this.title = String(pick(this.game.meta, "title") ?? "Untitled game");
    }

    addFile(path, raw) {
      let parsed;
      try { parsed = Engine.parseDocument(raw); }
      catch (error) {
        if (!(error instanceof AuthorError)) throw error;
        problems.add(error.message, path);
        parsed = { meta: {}, body: "" };
      }
      const { meta, body } = parsed;
      const file = path.replace(/\.(md|txt)$/i, "").toLowerCase();
      const isIndex = /(^|\/)index$/.test(file) && file !== "index";
      const key = isIndex ? parentOf(file) : file;
      if (this.docs.has(key)) problems.add("Another file has the same name, so this one is ignored.", path);
      else {
        let step = pick(meta, "step") ?? null;
        if (step !== null && (typeof step !== "number" || step < 0)) {
          problems.add(`step must be a number from 0 up, not "${step}".`, path);
          step = null;
        }
        this.docs.set(key, {
          key, path, meta, body, isIndex, step,
          id: String(pick(meta, "id") ?? key.split("/").pop()).toLowerCase(),
          type: String(pick(meta, "type") ?? "").toLowerCase(),
          tags: Engine.toList(pick(meta, "tags")).map(norm),
          folder: isIndex ? key : parentOf(key),
        });
      }
      for (let folder = parentOf(file); folder; folder = parentOf(folder)) this.folders.add(folder);
    }

    /* Paths to try for a name written inside a document: next to it first, then from the root. */
    paths(name, from) {
      const wanted = String(name).trim().toLowerCase().replace(/\.(md|txt)$/, "").replace(/\/+$/, "");
      const base = this.docs.get(from)?.folder ?? "";
      const join = (start, rest) => {
        const out = start ? start.split("/") : [];
        for (const part of rest.split("/")) {
          if (part === "..") out.pop();
          else if (part && part !== ".") out.push(part);
        }
        return out.join("/");
      };
      if (/^\.\.?\//.test(wanted)) return { wanted, tries: [join(base, wanted)], relative: true };
      return { wanted, tries: [join(base, wanted), join("", wanted)], relative: false };
    }

    /* A name, path or id -> document (or null). */
    find(name, from) {
      if (Engine.isRef(name)) return this.docs.get(name.slice(1)) ?? null;
      const { wanted, tries, relative } = this.paths(name, from);
      for (const path of tries) if (this.docs.has(path)) return this.docs.get(path);
      if (relative || !wanted) return null;
      const same = this.byId.get(wanted) ?? [];
      if (same.length > 1)
        problems.add(`"${wanted}" could be ${same.map((doc) => doc.path).join(" or ")}. Write the full path.`, this.docs.get(from)?.path);
      return same[0] ?? null;
    }

    /* A bag is a folder (its documents) or one file (its lines). */
    bag(name, from) {
      if (Engine.isRef(name)) return this.fileBag(this.docs.get(name.slice(1)));
      const { wanted, tries, relative } = this.paths(name, from);
      for (const path of tries) {
        const doc = this.docs.get(path);
        if (doc && !doc.isIndex) return doc.type === "table" ? this.tableBag(doc) : this.fileBag(doc);
        if (this.folders.has(path)) return this.folderBag(path);
      }
      if (relative || !wanted) return null;
      const doc = (this.byId.get(wanted) ?? []).find((item) => !item.isIndex);
      if (doc) return doc.type === "table" ? this.tableBag(doc) : this.fileBag(doc);
      const folder = [...this.folders].find((path) => path.endsWith("/" + wanted));
      return folder ? this.folderBag(folder) : null;
    }

    fileBag(doc) {
      if (!doc) return null;
      const lines = doc.body.split("\n").map((line) => line.trim()).filter((line) => line && !/^#+\s/.test(line));
      const bullets = lines.filter((line) => /^[-*]\s+/.test(line)).map((line) => line.replace(/^[-*]\s+/, ""));
      return { key: doc.key, entries: (bullets.length ? bullets : lines).map((value) => ({ value })) };
    }

    /* A weighted table (spec 007) as a bag: its rows as written (the run weighs them), and every element any row can
       reach, without weights, for whoever only needs to know what it can give (the index of references, the board). */
    tableBag(doc, seen = []) {
      const rows = Engine.tableRows(doc);
      const reached = new Map();
      for (const row of rows) {
        if (row.pick !== undefined) { const found = this.find(String(row.pick), doc.key); if (found) reached.set(found.key, found); }
        else if (row.tag !== undefined) {
          const tag = norm(String(row.tag));
          for (const other of this.docs.values()) if (other.key !== Engine.START_FILE && !other.isIndex && other.tags.includes(tag)) reached.set(other.key, other);
        } else if (row.table !== undefined) {
          const inner = this.find(String(row.table), doc.key);
          if (inner?.type === "table" && !seen.includes(inner.key) && inner.key !== doc.key)
            for (const entry of this.tableBag(inner, [...seen, doc.key]).entries) reached.set(entry.doc.key, entry.doc);
        }
      }
      return { key: doc.key, table: rows, entries: [...reached.values()].map((found) => ({ value: Engine.REF + found.key, doc: found })) };
    }

    /* The whole game as a bag, for a draw by tag with no folder (/drawfrom(tag=foe)): every document but game.md and
       the index documents of folders, in path order. Its key names the tags, so "never twice" is kept per set of tags. */
    everything(tags) {
      const docs = [...this.docs.values()].filter((doc) => doc.key !== Engine.START_FILE && !doc.isIndex)
        .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      return { key: `#tags:${tags.join(",")}`, entries: docs.map((doc) => ({ value: Engine.REF + doc.key, doc })) };
    }

    /* A subfolder with an index.md counts as one entry; without it, its files count one by one. */
    folderBag(folder) {
      const insideIndexed = (key) => {
        for (let up = parentOf(key); up.length > folder.length; up = parentOf(up)) if (this.docs.get(up)?.isIndex) return true;
        return false;
      };
      const docs = [...this.docs.values()].filter((doc) => doc.key.startsWith(folder + "/") && !insideIndexed(doc.key));
      return { key: folder, entries: docs.map((doc) => ({ value: Engine.REF + doc.key, doc })) };
    }
  };
})();
