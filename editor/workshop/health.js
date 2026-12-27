/* Game health: how playable the game is, as the share of the checks that apply which pass, each weighing the same
   (spec US5, research R9). A check that does not apply ("not used yet") neither raises nor lowers it. Before the
   game has a place there is no percentage, only a beginning. Each check says what, where and what to do. */
(() => {
  const names = (keys) => keys.map((key) => Editor.workshop.board?.titleOf?.(`${key}.md`, { meta: {} }) ?? key);
  const list = (keys) => {
    const shown = names(keys);
    return shown.length > 3 ? `${shown.slice(0, 3).join(", ")} and ${shown.length - 3} more` : shown.join(", ");
  };
  const pass = (say) => ({ status: "pass", docs: [], say });
  const fail = (docs, say) => ({ status: "fail", docs, say });
  const na = (say) => ({ status: "na", docs: [], say });

  const CHECKS = [
    { id: "start", label: "Play has a starting point",
      test: (f) => (f.start ? pass("Play starts somewhere.") : fail([Engine.START_FILE], "Play does not start anywhere yet. On the game card, pin where play starts.")) },
    { id: "reachable", label: "Every place can be reached",
      test: (f) => (!f.places.length ? na("No places yet.") : !f.unreachable.length ? pass("Every place and scene can be reached from the start.")
        : fail(f.unreachable, `${f.unreachable.length === 1 ? "1 place cannot" : `${f.unreachable.length} places cannot`} be reached: ${list(f.unreachable)}. Lead a path to ${f.unreachable.length === 1 ? "it" : "them"}.`)) },
    { id: "dead-ends", label: "No dead ends",
      test: (f) => (!f.locations.length ? na("No places yet.") : !f.deadEnds.length ? pass("From every place the player can go on.")
        : fail(f.deadEnds, `No way onward from ${list(f.deadEnds)}. Pin a path out, or an ending.`)) },
    { id: "ending", label: "There is an ending",
      test: (f) => (f.reachableEndings.length ? pass("The player can reach an ending.")
        : fail(f.endings.map((e) => e.doc), f.endings.length ? "The endings cannot be reached yet. Lead the player to one." : "There is no ending yet. Pin \"Ends the story\" somewhere the player can get to.")) },
    { id: "stats", label: "Every stat changes",
      test: (f) => (!f.stats.length ? na("No stats yet.") : !f.statsNever.length ? pass("Something changes every stat.")
        : fail(f.statsNever, `Nothing ever changes ${list(f.statsNever)}. Make something add to it or take from it.`)) },
    { id: "items", label: "Every item can be found",
      test: (f) => (!f.items.length ? na("No items yet.") : !f.itemsNever.length ? pass("Something gives every item.")
        : fail(f.itemsNever, `Nothing gives ${list(f.itemsNever)}. Make something give it to the player.`)) },
    { id: "lore", label: "Every lore entry can be learned",
      test: (f) => (!f.lore.length ? na("No lore yet.") : !f.loreNever.length ? pass("Every lore entry can be learned.")
        : fail(f.loreNever, `Nothing teaches ${list(f.loreNever)}. Make something teach it.`)) },
    { id: "problems", label: "No problems",
      test: (f) => (!f.problems ? pass("The checker finds no problems.")
        : fail([...new Set(f.problemList.map((p) => p.where).filter(Boolean))].map((path) => Editor.workshop.board.keyOf(path)), `${f.problems === 1 ? "1 problem" : `${f.problems} problems`} to fix. Tap to see where.`)) },
  ];

  function health(facts) {
    const checks = CHECKS.map((check) => ({ id: check.id, label: check.label, ...check.test(facts) }));
    const counted = checks.filter((check) => check.status !== "na");
    const passed = counted.filter((check) => check.status === "pass").length;
    const percent = facts.places.length ? Math.round((100 * passed) / Math.max(1, counted.length)) : null;
    return { percent, checks };
  }

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.health = health;
  Editor.workshop.health.CHECKS = CHECKS;
})();
