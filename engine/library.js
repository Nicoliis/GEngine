/* The library is every document of the loaded game, exactly as written.
   It answers "which document is this name?" and "what is inside this bag?". */
(() => {
  const { AuthorError, problems, pick, norm } = Engine;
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
        if (doc && !doc.isIndex) return this.fileBag(doc);
        if (this.folders.has(path)) return this.folderBag(path);
      }
      if (relative || !wanted) return null;
      const doc = (this.byId.get(wanted) ?? []).find((item) => !item.isIndex);
      if (doc) return this.fileBag(doc);
      const folder = [...this.folders].find((path) => path.endsWith("/" + wanted));
      return folder ? this.folderBag(folder) : null;
    }

    fileBag(doc) {
      if (!doc) return null;
      const lines = doc.body.split("\n").map((line) => line.trim()).filter((line) => line && !/^#+\s/.test(line));
      const bullets = lines.filter((line) => /^[-*]\s+/.test(line)).map((line) => line.replace(/^[-*]\s+/, ""));
      return { key: doc.key, entries: (bullets.length ? bullets : lines).map((value) => ({ value })) };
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
