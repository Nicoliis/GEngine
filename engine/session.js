/* What is open right now, and everything the visual elements can ask for. */
(() => {
  const { AuthorError, problems, store, pick, norm } = Engine;

  /* Words of the interface. A game replaces any of them with "labels:" in game.md. */
  const LABELS = {
    "begin": "Begin", "continue": "Continue", "new-run": "New run", "leave": "Close game", "menu": "Menu",
    "stats": "Condition", "inventory": "Carried", "empty-inventory": "Nothing yet.", "tools": "Tools", "consumables": "Consumables",
    "use": "Use", "read": "Read", "back": "Back", "journal": "Journal", "chronicle": "What happened",
    "exits": "Ways onward", "visited": "visited", "inaccessible": "You cannot go there.", "the-end": "The end", "unlocked": "Unlocked",
    "story": "Story", "more": "More", "empty-journal": "Nothing yet.", "empty-chronicle": "Nothing yet.",
  };
  Engine.label = (name) => {
    const own = pick(pick(Engine.session.library?.game.meta, "labels"), name);
    return own === undefined ? LABELS[name] ?? name : String(own);
  };

  const session = (Engine.session = {
    screen: "loader", library: null, profile: null, run: null,
    saved: false, changed: false, reading: null, author: false, error: "", recent: [],
  });
  const slot = (kind, title = session.library.title) => `${kind}:${norm(title)}`;
  const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const place = () => `${session.screen}|${session.reading}|${session.run?.here()}|${Boolean(session.run?.state.ended)}`;

  /* Every change goes through here: do it, save, draw. */
  const change = async (action) => {
    const before = place();
    try { await action(); }
    catch (error) {
      if (error instanceof AuthorError) session.error = error.message;
      else { console.error(error); problems.add(`The engine failed: ${error.message}`); session.error = error.message; }
    }
    if (session.run?.state.begun) store.set(slot("run"), session.run.state);
    if (session.library) store.set(slot("profile"), session.profile);
    UI.render();
    /* Somewhere new (a place, a scene, a page, the ending): the page and its scrolling parts start at the top. */
    if (place() !== before) { scrollTo(0, 0); dispatchEvent(new Event("engine:moved")); }
  };

  const open = async (files) => {
    problems.clear();
    session.error = "";
    const library = new Engine.Library(files);
    Engine.check(library);
    library.problems = [...problems.list];
    session.library = library;
    session.profile = (await store.get(slot("profile"))) ?? { runs: 0, unlocks: {} };
    const saved = await store.get(slot("run"));
    session.saved = Boolean(saved && !saved.ended);
    session.changed = session.saved && saved.hash !== library.hash;
    session.run = session.saved ? new Engine.Run(library, session.profile, saved) : Engine.Run.create(library, session.profile, newSeed());
    session.screen = "title";
    session.reading = null;
    await store.set(slot("game"), { title: library.title, files, opened: Date.now() });
  };

  const listRecent = async () => {
    const keys = (await store.keys()).filter((key) => String(key).startsWith("game:"));
    const games = await Promise.all(keys.map((key) => store.get(key)));
    session.recent = games.filter(Boolean).sort((a, b) => b.opened - a.opened).map(({ title }) => title);
  };

  /* Things the elements can do. */
  Engine.do = {
    openZip: (file) => change(async () => open(await Engine.readZip(await file.arrayBuffer()))),
    openFolder: (files) => change(async () => open(await Engine.readFolder(files))),
    openDrop: (dataTransfer) => { const reading = Engine.readDrop(dataTransfer); return change(async () => open(await reading)); },
    openRecent: (title) => change(async () => open((await store.get(slot("game", title))).files)),
    forget: (title) => change(async () => {
      for (const kind of ["game", "run", "profile"]) await store.remove(slot(kind, title));
      await listRecent();
    }),
    closeGame: () => change(async () => {
      if (session.run.state.begun) await store.set(slot("run"), session.run.state);
      await store.set(slot("profile"), session.profile);
      Object.assign(session, { screen: "loader", library: null, run: null, profile: null, reading: null, error: "" });
      problems.clear();
      await listRecent();
    }),
    begin: () => change(() => {
      session.screen = "play";
      if (!session.run.state.begun) session.run.begin();
    }),
    newRun: (seed) => change(() => {
      problems.list = [...session.library.problems]; /* forget what only the last run found */
      session.run = Engine.Run.create(session.library, session.profile, seed || newSeed());
      Object.assign(session, { screen: "play", reading: null, saved: false, changed: false });
      session.run.begin();
    }),
    take: (n) => change(() => session.run.take(n)),
    use: (key) => change(() => session.run.use(key)),
    read: (name) => change(() => {
      const doc = session.library.find(name, null);
      if (!doc) return;
      session.run.touch(doc.key, null);
      if (doc.type === "lore" && !session.run.state.known.includes(doc.key)) session.run.state.known.push(doc.key);
      session.reading = doc.key;
    }),
    /* The player has seen what the last decision caused */
    dismiss: () => change(() => {
      const entry = session.run.state.log.at(-1);
      if (entry) entry.seen = true;
    }),
    stopReading: () => change(() => { session.reading = null; }),
    toggleAuthor: () => change(() => { session.author = !session.author; }),
  };

  Engine.start = async () => { await listRecent(); UI.render(); };
})();
