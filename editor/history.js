/* Undo and redo: every change to the game's documents since it was opened.
   A change keeps a copy of each document it touched, before and after (null when absent). Copies carry the
   document's original header text, so undoing back to the start gives files identical to the ones read.
   Typing is gathered: a document's edits become one change 600 ms after the last of them.
   The history lives in memory only; it is cleared when another game is opened, not when saving. */
(() => {
  const copy = (doc) => (doc ? structuredClone(doc) : null);
  const textOf = (doc) => (doc ? Editor.writeDocument(doc) : null);
  const QUIET = 600;

  const history = {
    done: [], undone: [],
    committed: new Map(), /* path -> copy of the document as the history last saw it */
    pending: new Map(), /* path -> timer */
    docs: () => new Map(),
    apply: () => {},
    label: (paths) => paths.join(", "),
    get canUndo() { return this.done.length > 0 || this.pending.size > 0; },
    get canRedo() { return this.undone.length > 0; },

    /* attach({ docs: () => Map(path -> doc), apply(change, how), label(before, after, paths) }) */
    attach(options) { Object.assign(this, options); },

    /* A game was opened: start from what was read. */
    clear() {
      for (const timer of this.pending.values()) clearTimeout(timer);
      Object.assign(this, { done: [], undone: [], pending: new Map(), committed: new Map() });
      for (const [path, doc] of this.docs()) this.committed.set(path, copy(doc));
    },

    /* A document was edited: gather its edits into one change. */
    touched(path) {
      if (!path) return;
      clearTimeout(this.pending.get(path));
      this.pending.set(path, setTimeout(() => this.commit(path), QUIET));
    },

    commit(path) {
      clearTimeout(this.pending.get(path));
      this.pending.delete(path);
      const now = this.docs().get(path) ?? null;
      const was = this.committed.get(path) ?? null;
      if (textOf(now) === textOf(was)) return;
      this.push(new Map([[path, was]]), new Map([[path, copy(now)]]));
    },

    flush() { for (const path of [...this.pending.keys()]) this.commit(path); },

    /* Edits that a recorded change is about to include: no gathered change of their own. */
    quiet(paths) { for (const path of paths) { clearTimeout(this.pending.get(path)); this.pending.delete(path); } },

    /* A change made in one go (create, rename, delete, a finished flow): before and after are Maps path -> doc|null. */
    record(label, before, after) {
      this.flush();
      const b = new Map([...before].map(([path, doc]) => [path, copy(doc)]));
      const a = new Map([...after].map(([path, doc]) => [path, copy(doc)]));
      this.push(b, a, label);
    },

    push(before, after, label) {
      const change = { label: label ?? this.label(before, after, [...after.keys()]), before, after };
      this.done.push(change);
      this.undone = [];
      for (const [path, doc] of after) this.committed.set(path, copy(doc));
      return change;
    },

    move(from, to, side, how) {
      this.flush();
      const change = from.pop();
      if (!change) return null;
      for (const [path, doc] of change[side]) this.committed.set(path, copy(doc));
      to.push(change);
      this.apply(change, how, change[side]);
      return change;
    },
    undo() { return this.move(this.done, this.undone, "before", "Undone"); },
    redo() { return this.move(this.undone, this.done, "after", "Redone"); },
  };

  Editor.history = history;
})();
