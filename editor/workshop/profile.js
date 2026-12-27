/* The author profile: what this author has unlocked, the quests they have done or skipped, the badges they have
   earned, and which mode and view they used last. It is about the author, never about a game, so it holds no game
   content (constitution v1.3.1, Principle V, "Author profile"): only ids, a game's title and a date.
   One entry per browser, localStorage["editor-profile"], shared by every game and by every tab (the storage event).
   If the browser refuses storage, the profile lives in memory and the author is told once. */
(() => {
  Editor.workshop = Editor.workshop ?? {};

  const KEY = "editor-profile";
  const fresh = () => ({ v: 1, unlocked: [], questsDone: [], skipped: [], badges: {}, mode: "workshop", view: null });
  const tidy = (value) => {
    const base = fresh();
    if (!value || typeof value !== "object" || value.v !== 1) return base;
    return {
      v: 1,
      unlocked: Array.isArray(value.unlocked) ? value.unlocked.filter((id) => typeof id === "string") : [],
      questsDone: Array.isArray(value.questsDone) ? value.questsDone.filter((id) => typeof id === "string") : [],
      skipped: Array.isArray(value.skipped) ? value.skipped.filter((id) => typeof id === "string") : [],
      badges: value.badges && typeof value.badges === "object" ? value.badges : {},
      mode: value.mode === "advanced" ? "advanced" : "workshop",
      view: value.view === "board" || value.view === "stack" ? value.view : null,
    };
  };

  let memory = null; /* set when storage is refused */
  let warned = false;
  const listeners = [];

  const read = () => {
    if (memory) return structuredClone(memory);
    try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "null")); }
    catch { return memory ? structuredClone(memory) : fresh(); }
  };
  const write = (value) => {
    try { localStorage.setItem(KEY, JSON.stringify(value)); memory = null; }
    catch {
      memory = structuredClone(value);
      if (!warned) { warned = true; Editor.app?.say("This browser does not keep your progress: unlocks and badges last until the page is closed."); }
    }
  };

  /* Chapter quests done or skipped decide the rank; suggested and teaching quests done count towards Loremaster. */
  const RANKS = ["Apprentice", "Journeyman", "Storyteller", "Loremaster"];
  const rankOf = (profile) => {
    const chapter = new Set([...profile.questsDone, ...profile.skipped].filter((id) => /^q\d/.test(id))).size;
    const beyond = profile.questsDone.filter((id) => /^[st]-/.test(id)).length;
    if (chapter >= 8 && beyond >= 5) return RANKS[3];
    if (chapter >= 6) return RANKS[2];
    if (chapter >= 3) return RANKS[1];
    return RANKS[0];
  };

  addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    for (const listener of listeners) listener(read());
  });

  Editor.workshop.profile = {
    RANKS,
    get: read,
    /* update(fn): fn changes a copy; the copy is stored and returned. */
    update(fn) {
      const value = read();
      fn(value);
      const kept = tidy(value);
      write(kept);
      return kept;
    },
    startOver() {
      memory = null;
      try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
      return read();
    },
    unlockAll(ids) { return this.update((profile) => { profile.unlocked = [...new Set([...profile.unlocked, ...ids])]; }); },
    unlock(ids) { return this.unlockAll(ids); },
    rank: (profile = read()) => rankOf(profile),
    /* Another tab changed the profile. */
    onChange: (listener) => { listeners.push(listener); },
    /* For the tests: forget a refused storage and the warning. */
    reset: () => { memory = null; warned = false; },
  };
})();
