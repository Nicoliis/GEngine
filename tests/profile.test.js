/* The author profile (constitution v1.3.1): kept in the browser, holds no game content, survives refused storage,
   and decides the writer's rank and the tools Workshop mode offers. */
(() => {
  group("Workshop: author profile and tools");

  const { profile, tools } = Editor.workshop;
  const fresh = () => { profile.reset(); return profile.startOver(); };

  test("a fresh profile starts in Workshop mode with nothing unlocked or earned", () => {
    const value = fresh();
    equal(value, { v: 1, unlocked: [], questsDone: [], skipped: [], badges: {}, mode: "workshop", view: null });
  });

  test("update keeps what it changed; start over clears it", () => {
    fresh();
    profile.update((p) => { p.unlocked.push("card:item"); p.view = "stack"; });
    equal(profile.get().unlocked, ["card:item"]);
    equal(profile.get().view, "stack");
    profile.startOver();
    equal(profile.get().unlocked, []);
  });

  test("unlock everything adds every tool", () => {
    fresh();
    profile.unlockAll(tools.all());
    equal(tools.all().every((id) => tools.unlocked(profile.get()).has(id)), true);
  });

  test("the rank follows the quests done or skipped", () => {
    const rank = (chapter, beyond = 0) => profile.rank({ ...fresh(), questsDone: [...Array(chapter).keys()].map((i) => `q${i + 1}-x`).concat([...Array(beyond).keys()].map((i) => `s-rule-${i}`)) });
    equal([rank(0), rank(2), rank(3), rank(5), rank(6), rank(8)], ["Apprentice", "Apprentice", "Journeyman", "Journeyman", "Storyteller", "Storyteller"]);
    equal(rank(8, 4), "Storyteller");
    equal(rank(8, 5), "Loremaster");
    equal(profile.rank({ ...fresh(), skipped: ["q1-a", "q2-b", "q3-c"] }), "Journeyman", "skipped chapter quests count");
  });

  test("refused storage keeps the profile in memory and says so once", () => {
    fresh();
    const said = [];
    const app = Editor.app;
    Editor.app = { say: (text) => said.push(text) };
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error("full"); };
    try {
      profile.update((p) => { p.unlocked.push("card:stat"); });
      profile.update((p) => { p.unlocked.push("card:item"); });
      equal(profile.get().unlocked, ["card:stat", "card:item"]);
      equal(said.length, 1);
    } finally {
      Storage.prototype.setItem = original;
      Editor.app = app;
      fresh();
    }
  });

  test("a change from another tab reaches the listeners", () => {
    fresh();
    let seen = null;
    profile.onChange((value) => { seen = value; });
    localStorage.setItem("editor-profile", JSON.stringify({ ...profile.get(), unlocked: ["flags"] }));
    dispatchEvent(new StorageEvent("storage", { key: "editor-profile" }));
    equal(seen?.unlocked, ["flags"]);
    fresh();
  });

  test("a fresh profile offers only the start tools; a quest in progress lends its own", () => {
    const value = fresh();
    equal([...tools.unlocked(value)].sort(), ["card:game", "card:page", "card:place", "paths", "play", "write"]);
    const quest = { unlocks: ["card:item", "give-take", "actions"], uses: ["write"] };
    const lent = tools.offered(value, quest);
    assert(lent.has("card:item") && lent.has("actions"), "quest 4's tools are lent");
    assert(!tools.unlocked(value).has("card:item"), "lending does not unlock");
  });
})();
