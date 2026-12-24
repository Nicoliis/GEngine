/* Unfinished elements, kept in this browser until they are finished or discarded (constitution v1.2.0,
   Principle V). A draft never reaches the game folder, a ZIP, the problems list, the index or play test:
   it is not one of the game's documents until its flow is finished.
   Stored per game under localStorage["editor-drafts:<game title>"]; if storage is refused, drafts are kept
   in memory and the author is told once that they will not survive a reload. */
(() => {
  const memory = new Map();
  let warned = false;
  let title = () => "untitled";
  const key = () => `editor-drafts:${Engine.norm(title())}`;

  const read = () => {
    try { return JSON.parse(localStorage.getItem(key()) ?? "[]"); }
    catch { return memory.get(key()) ?? []; }
  };
  const write = (list) => {
    try { localStorage.setItem(key(), JSON.stringify(list)); }
    catch {
      memory.set(key(), list);
      if (!warned) { warned = true; Editor.app?.say("This browser does not keep unfinished elements: they will be lost if the page reloads."); }
    }
  };

  Editor.drafts = {
    /* attach(() => the open game's title) */
    attach: (getTitle) => { title = getTitle; },
    list: () => read().sort((a, b) => b.created - a.created),
    get: (id) => read().find((draft) => draft.id === id) ?? null,
    save: (draft) => {
      const list = read().filter((other) => other.id !== draft.id);
      list.push({ created: Date.now(), ...draft });
      write(list);
      return draft.id;
    },
    remove: (id) => write(read().filter((draft) => draft.id !== id)),
    newId: () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  };
})();
