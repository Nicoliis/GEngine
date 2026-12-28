/* Workshop mode's shell (specs/004-workshop-mode/contracts/shell.md): the top bar, the board or the stack, the
   sticky note with the quest and the health meter, and the sheets (a card's writing side, a new card, more tools,
   the profile, the quest log, badges, health). After every check of the game (Editor.app.onCheck) it works out the
   board, the facts, health and badges again from the files.
   The quest note is different: it moves only when the author presses something (Start, Next step, Back, Done ✔,
   Next quest, Skip). A quest is completed, recorded and stamped when Done ✔ finds the files doing what it asks.
   Badges belong to the game: it has a badge while its files meet it. One it gains while being edited is stamped;
   the ones it already has when it is opened are shown quietly.
   Everything here is drawn by elements in editor/elements/workshop/ (top-bar, note, board, stack, zoom, sheet and what
   the sheets hold); each replaces its empty placeholder in editor/index.html the first time it is drawn. */
(() => {
  const W = Editor.workshop;
  const $ = (selector) => document.querySelector(`#workshop ${selector}`);

  const state = {
    built: false, camera: null, fitted: false, model: null, placed: null, facts: null, health: null,
    sheet: null, /* { path, view, known } when a card is open; { other: true } for other sheets */
    drafts: new Map(), hidden: new Map(), started: null, step: null, finished: null, notYet: null, shown: undefined, highlight: null,
    /* Quests skipped while this game is open: forgotten when another game opens or the page reloads. */
    skippedNow: new Set(),
    fresh: true, noteOpen: true, keyToPath: new Map(), suggestions: [], writing: false, badges: null,
  };

  const profile = () => W.profile.get();
  const lending = () => {
    return questOf(state.started ?? state.shown);
  };
  const offered = () => W.tools.offered(profile(), lending());
  const textOf = (path) => { const doc = Editor.app.documents().get(path); return doc ? Editor.writeDocument(doc) : null; };
  const say = (text) => { const node = document.getElementById("ws-say"); if (node) node.textContent = text; };
  const titleOf = (path) => Editor.app.titleOfDoc(path, Editor.app.documents().get(path));

  /* ---------- the parts of Workshop mode, as elements ---------- */

  const shown = {};
  /* The element `name` in place of the placeholder `selector` the first time, then updated in place. */
  const show = (selector, name, props) => {
    if (shown[name]?.root.isConnected) { shown[name].update(props); return shown[name].root; }
    const node = Editor.ui.mount(`workshop/${name}`, props);
    $(selector).replaceWith(node);
    shown[name] = Editor.ui.instance(node);
    return node;
  };

  /* ---------- the top bar ---------- */

  let moreOpen = false;
  const topActions = {
    save: () => Editor.app.save(), undo: () => Editor.app.undo(), redo: () => Editor.app.redo(), play: () => Editor.app.play(),
    newCard: () => newCardSheet(), toggleView: () => toggleView(), quests: () => questLog(), badges: () => badgesSheet(), advanced: () => toAdvanced(),
    toggleMore: () => more(),
    moreRedo: () => { closeMore(); Editor.app.redo(); }, moreQuests: () => { closeMore(); questLog(); }, moreBadges: () => { closeMore(); badgesSheet(); },
    moreProfile: () => { closeMore(); profileSheet(); },
    /* The three ways to look at the game, as one choice. */
    view: (view) => { closeMore(); if (view === "advanced") toAdvanced(); else setView(view); },
    openFolder: () => { closeMore(); Editor.app.openFolder(); }, openZip: () => { closeMore(); Editor.app.openZip(); },
    newGame: () => { closeMore(); Editor.app.newGame({ workshop: true }); },
  };
  const buttons = () => show(".ws-top", "top-bar", {
    save: document.getElementById("save").textContent, canUndo: Editor.history.canUndo, canRedo: Editor.history.canRedo,
    view: currentView(), moreOpen, actions: topActions,
  });
  const more = () => {
    moreOpen = !moreOpen;
    buttons();
    if (moreOpen) $(".ws-more")?.querySelector("button")?.focus();
  };
  const closeMore = () => { if (moreOpen) { moreOpen = false; buttons(); } };

  const toAdvanced = () => {
    if (state.sheet?.path) Editor.app.open(state.sheet.path);
    closeSheet({ stay: true });
    Editor.app.showMode("advanced");
  };

  /* ---------- board or stack ---------- */

  const currentView = () => {
    const chosen = profile().view;
    if (chosen) return chosen;
    /* Not chosen: the stack when the whole board would make cards too small to tap. */
    const viewport = $(".ws-viewport");
    if (!state.placed || !viewport) return "board";
    const box = viewport.getBoundingClientRect();
    const width = W.board.MARGIN * 2 + state.placed.width * W.board.UNIT_X, height = W.board.MARGIN * 2 + state.placed.height * W.board.UNIT_Y;
    return Math.min(box.width / width, box.height / height) < W.board.TAP_MIN && state.model.cards.length > 40 ? "stack" : "board";
  };
  const toggleView = () => setView(currentView() === "stack" ? "board" : "stack");
  const setView = (view) => {
    W.profile.update((p) => { p.view = view; });
    state.fitted = false;
    drawBoard();
    buttons();
  };

  const tap = (item, event) => {
    if (currentView() === "board" && state.camera?.tooSmall()) { state.camera.tapZoom(event); return; }
    if (item.draft) {
      Editor.app.showMode("advanced");
      Editor.flow.resume(item.draft);
      return;
    }
    if (!item.path) { state.highlight = state.highlight === item.id ? null : item.id; drawBoard(); return; }
    flip(item.path);
  };
  const problem = (item) => {
    const found = state.facts?.problemList.find((p) => p.where === item.path);
    Editor.reveal({ path: item.path, trail: found?.at?.trail ?? [], view: found?.at ? Editor.refs.viewOf(found.at.trail) : null });
  };

  const drawBoard = () => {
    if (!state.model) return;
    const view = currentView();
    const options = { onTap: tap, onProblem: problem, highlight: state.highlight };
    const stackEl = show(".ws-stack", "stack", view === "stack" ? W.board.stack(state.model, options) : {});
    const viewport = $(".ws-viewport");
    viewport.hidden = view === "stack";
    stackEl.hidden = view !== "stack";
    if (view === "board") {
      const size = W.board.draw($(".board"), state.model, state.placed, options);
      state.camera.size(size.width, size.height);
      if (!state.fitted) { state.fitted = true; requestAnimationFrame(() => fitOrStart()); }
    }
    W.coach.again();
  };
  /* At first the board shows the top: the game card and where play starts, at a size that can be tapped. */
  const fitOrStart = () => {
    state.camera.fit();
    if (state.camera.tooSmall()) {
      const game = state.placed.grid.get("game.md");
      if (game) { const c = state.camera.cardCentre(game); state.camera.centre(c.x, c.y + 120, 0.8); }
    }
  };
  const zoomAt = (factor) => { const b = $(".ws-viewport").getBoundingClientRect(); state.camera.zoomAt(factor, b.width / 2, b.height / 2); };
  const zoomControls = () => Editor.ui.mount("workshop/zoom", { fit: () => state.camera.fit(), in: () => zoomAt(1.2), out: () => zoomAt(1 / 1.2) });

  const reveal = (path) => {
    closeSheet({ stay: true });
    showCard(path);
  };
  const showCard = (path) => {
    state.highlight = path;
    if (currentView() === "stack") {
      drawBoard();
      document.querySelector(`#workshop .ws-stack [data-id="${CSS.escape(path)}"]`)?.scrollIntoView({ block: "center" });
      return;
    }
    drawBoard();
    const at = state.placed?.grid.get(path);
    if (at) { const c = state.camera.cardCentre(at); state.camera.centre(c.x, c.y, Math.max(state.camera.view.scale, 0.8)); }
  };

  /* ---------- sheets ---------- */

  const sheetEl = () => $(".ws-sheet");
  const openSheet = (title, content, { card = null } = {}) => {
    closeMore();
    const sheet = show(".ws-sheet", "sheet", { title, content, card: Boolean(card), close: () => closeSheet() });
    sheet.hidden = false;
    state.sheet = card ? { path: card, known: textOf(card) } : { other: true };
    /* Another card or sheet starts at its top, not where the last one was scrolled to. */
    sheet.scrollTop = 0;
    sheet.querySelector("input, textarea, button")?.focus({ preventScroll: true });
    W.coach.again();
  };
  const closeSheet = ({ stay = false } = {}) => {
    const sheet = sheetEl();
    if (!sheet || sheet.hidden) return;
    const was = state.sheet?.path;
    Editor.history.flush();
    sheet.hidden = true;
    show(".ws-sheet", "sheet", { title: null, content: null, card: false, close: () => closeSheet() });
    state.sheet = null;
    buttons();
    /* Back on the board at the card just closed, so it is never lost off screen. */
    if (was && !stay && Editor.app.documents().has(was)) showCard(was);
    W.coach.again();
  };

  /* A card's writing side. */
  const env = {
    pendingCreate: null,
    offered,
    /* A part made with a tool this author has not unlocked (shown anyway, or lent by the quest in progress). */
    isNew: (tool) => Boolean(tool) && !W.tools.unlocked(profile()).has(tool),
    typed: () => { Editor.changed(); if (state.sheet?.path) state.sheet.known = textOf(state.sheet.path); buttons(); },
    write: (path, fn) => {
      const create = env.pendingCreate;
      env.pendingCreate = null;
      /* Rewriting a header drops its # comments: ask once before the first rewrite, as the advanced editor does. */
      const doc = Editor.app.documents().get(path);
      if (doc && !doc.commentWarned && /^\s*#\s/m.test(doc.head ?? "")) {
        if (!confirm("Changing this header removes its # comments. Continue?")) { state.sheet?.view?.redraw(); return; }
        doc.commentWarned = true;
      }
      state.writing = true;
      try {
        if (create) Editor.app.createDocument(create.path, create.doc, `Created ${titleOf(create.path) || create.path}`, [{ path, apply: () => fn() }]);
        else Editor.app.together([path], fn);
      } finally { state.writing = false; }
      if (state.sheet?.path) state.sheet.known = textOf(state.sheet.path);
      refresh();
    },
    /* A blank asking for a place, an item, a lore entry or a scene also offers what pulls store (spec 006). */
    pick: (options) => W.pick({
      ...options,
      extra: options.extra ?? (W.tools.unlocked(profile()).has("tags-pulls") || offered().has("tags-pulls") ? W.stored.forKind(options.kind, state.sheet?.path ?? null)
        .map((entry) => ({ name: entry.write, write: entry.write, display: `${entry.label} (pulled)`, uses: [`Pulled on ${titleOf(entry.stored.path)}: ${entry.stored.size} can be pulled`] })) : []),
    }),
    advanced: (at) => { const path = state.sheet?.path; closeSheet({ stay: true }); if (path) Editor.reveal({ path, trail: at.trail, view: at.trail.length ? Editor.refs.viewOf(at.trail) : null }); },
    moreTools: () => moreToolsSheet(),
    close: () => closeSheet(),
    drafts: (path) => { if (!state.drafts.has(path)) state.drafts.set(path, []); return state.drafts.get(path); },
    play: (path) => Editor.app.play(path),
    rename: (path) => {
      const answer = prompt("New folder and file name. Other documents that mention the old name are not changed; the problems list will show them.", path)?.trim().replace(/\\/g, "/").replace(/^\/+/, "");
      if (!answer) return;
      const target = /\.(md|txt)$/i.test(answer) ? answer : `${answer}.md`;
      if ([...Editor.app.documents().keys()].some((other) => other.toLowerCase() === target.toLowerCase())) { alert(`There is already a file called ${target}.`); return; }
      if (/[<>:"|?*]|(^|\/)\.\.?(\/|$)/.test(target)) { alert(`"${target}" cannot be used as a file name.`); return; }
      closeSheet({ stay: true });
      Editor.app.renameDocument(path, target);
      flip(target);
    },
    remove: (path) => {
      if (!confirm(`Delete ${titleOf(path)}? The file is removed from the folder when you save.`)) return;
      closeSheet();
      Editor.app.removeDocument(path);
    },
  };

  const flip = (path) => {
    if (!Editor.app.documents().has(path)) return;
    const doc = Editor.app.documents().get(path);
    if (doc.error) { Editor.reveal({ path, trail: [], view: "text" }); return; }
    /* The open document of the editor, so the question about # comments applies here too (Principle V). */
    if (Editor.app.current() !== path) Editor.app.open(path);
    const host = Editor.ui.mount("workshop/card-host", {});
    openSheet(null, host, { card: path });
    state.sheet.view = W.card.render(host, path, env);
    const top = () => { sheetEl().scrollTop = 0; for (const box of host.querySelectorAll("textarea")) box.scrollTop = 0; };
    top();
    requestAnimationFrame(top);
    state.highlight = path;
    if (currentView() === "board") drawBoard();
  };

  /* + New card: the kind, then the name; nothing else. */
  const CARD_KINDS = [
    ["place", "Place", "Somewhere the player can be"], ["scene", "Scene", "A moment that takes over until the player leaves"],
    ["item", "Item", "Something to carry and use"], ["stat", "Stat", "A number the player watches"],
    ["lore", "Lore", "Something the player learns"], ["table", "Table", "Some things more often than others"], ["page", "Page", "Plain text: a note, or a choice"],
  ];
  const newCardSheet = (chosen = null) => {
    const open = offered();
    const kinds = CARD_KINDS.filter(([kind]) => open.has(W.tools.CARD_TOOL[kind]));
    if (!chosen) {
      openSheet("A new card", Editor.ui.mount("workshop/new-card", {
        kinds: kinds.map(([kind, label, explain]) => ({ kind, label, explain, icon: W.card.KIND_ICON[kind], choose: () => newCardSheet(kind) })),
        more: W.tools.allUnlocked(profile()) ? null : () => moreToolsSheet(),
      }));
      return;
    }
    const [, label] = CARD_KINDS.find(([kind]) => kind === chosen);
    openSheet(`A new ${label.toLowerCase()}`, Editor.ui.mount("workshop/new-card-form", {
      label: label.toLowerCase(),
      back: () => newCardSheet(),
      make: (text) => {
        const made = W.newDocument(chosen, text);
        Editor.app.createDocument(made.path, made.doc, `Created the ${label.toLowerCase()} ${text}`);
        closeSheet({ stay: true });
        flip(made.path);
        sheetEl().querySelector(".ws-text")?.focus();
      },
    }));
  };

  /* More tools…: what is locked, with Show me and I know this. */
  const moreToolsSheet = () => {
    const open = W.tools.unlocked(profile());
    openSheet("More tools", Editor.ui.mount("workshop/more-tools", {
      tools: W.tools.list.filter((tool) => !open.has(tool.id)).map((tool) => ({
        label: tool.label, explain: tool.explain,
        show: tool.quest ? () => { closeSheet(); start(W.quests.get(tool.quest)); } : null,
        know: () => { W.profile.unlock([tool.id]); moreToolsSheet(); say(`${tool.label} unlocked.`); },
      })),
    }));
  };

  const profileSheet = () => {
    const p = profile();
    const open = W.tools.unlocked(p);
    openSheet("Your profile", Editor.ui.mount("workshop/profile", {
      rank: W.profile.rank(p), done: p.questsDone.length, skipped: p.skipped.length,
      tools: W.tools.list.filter((tool) => open.has(tool.id)).map((tool) => tool.label).join(", "),
      unlock: () => { W.profile.unlockAll(W.tools.all()); profileSheet(); say("Every tool is unlocked."); },
      startOver: () => {
        if (!confirm("This resets your rank and tools in this browser. Your games, and their badges, are not changed. Continue?")) return;
        W.profile.startOver();
        W.profile.update((value) => { value.mode = "workshop"; });
        state.fresh = true;
        profileSheet();
        refresh();
      },
    }));
  };

  /* The badges of this game: earned while its files meet them. A ladder is one row: how far this game has got, the
     next step, and every step it has reached. */
  const badgesSheet = () => {
    const facts = state.facts;
    const has = new Set(facts ? W.badges.earnedBy(facts) : []);
    const { count } = W.badges;
    const title = facts?.title && facts.title !== "Untitled game" ? facts.title : "this game";
    openSheet(`Badges of ${title}`, Editor.ui.mount("workshop/badges", {
      earned: has.size, total: W.badges.list.length,
      singles: W.badges.singles.map((badge) => ({ name: badge.name, hint: badge.hint, has: has.has(badge.id) })),
      ladders: W.badges.ladders.map((ladder) => {
        const have = facts ? ladder.count(facts) : 0;
        const top = [...ladder.steps].reverse().find((step) => has.has(step.id));
        const next = ladder.steps.find((step) => !has.has(step.id));
        return {
          name: ladder.name, top: Boolean(top), title: top ? top.name : ladder.name,
          words: `This game: ${count(have)} ${ladder.what}.` + (next ? ` Next at ${count(next.at)}.` : " Every step earned!"),
          steps: ladder.steps.map((step) => ({ name: step.name, has: has.has(step.id), at: count(step.at) })),
        };
      }),
    }));
  };

  const healthSheet = () => {
    const result = state.health;
    openSheet(result.percent === null ? "Game health" : `Game health: ${result.percent}%`, Editor.ui.mount("workshop/health", {
      checks: result.checks.map((check) => {
        const path = check.docs.map((key) => state.keyToPath.get(key)).find(Boolean);
        return {
          status: check.status, label: check.label, say: check.say,
          words: { pass: "✔ Yes", fail: "✘ Not yet", na: "– Not used yet" }[check.status],
          show: check.status === "fail" && path ? () => reveal(path) : null,
        };
      }),
    }));
  };

  /* ---------- the sticky note: quest, suggestions, health ---------- */

  const meter = () => {
    const result = state.health;
    if (!result) return null;
    return result.percent === null ? { empty: true, open: healthSheet } : { percent: result.percent, open: healthSheet };
  };

  /* ---------- the quest note: it changes only when the author presses something ---------- */
  /* What the note shows is the author's choice, kept here: the quest shown (state.shown), the quest followed
     (state.started) and its step, a quest just completed (state.finished), and the suggestions as they were when
     the note came to them. Changes to the files never redraw any of it: a quest is completed by pressing Done ✔,
     which checks the files then (Principle V: whether it is done is still worked out from them). */

  const sample = (step) => (step.sample ? { text: step.sample, use: () => { if (!W.coach.useSample(step.sample)) say("Tap the text box first, then Use."); } } : null);
  const questOf = (id) => (id ? W.quests.get(id) ?? state.suggestions.find((s) => s.id === id) ?? null : null);
  /* The quest being followed, if any: started from the note, the quest log, or Show me. */
  const following = () => (state.facts ? questOf(state.started) : null);
  /* The step shown: the first when a quest starts, then wherever Next and Back (or All steps) take it. */
  const stepOf = (quest) => {
    if (state.step?.quest !== quest.id) state.step = { quest: quest.id, index: 0 };
    return Math.min(state.step.index, quest.steps.length - 1);
  };
  const goTo = (index) => { state.step.index = index; state.notYet = null; drawNote(); followNext(); };
  let allSteps = false;

  /* Where the note starts when a game opens: the first chapter quest its files do not do yet (and not skipped), or
     else the suggestions, worked out then and kept as they are until the author acts on them. */
  const nameOf = (key) => titleOf(pathOfKey(key) ?? `${key}.md`);
  const suggestNow = () => { state.suggestions = W.quests.suggest(state.facts, profile(), state.hidden, nameOf); };
  const settle = () => {
    state.shown = W.quests.current(state.facts, profile(), [...state.skippedNow])?.id ?? null;
    if (state.shown) state.suggestions = []; else suggestNow();
  };
  /* Next quest, Skip, Stop: after a chapter quest comes the next one in order (not skipped), whatever the files do;
     after the last, the suggestions. After a teaching quest or a suggestion, the note goes back to what it showed. */
  const advance = () => {
    const chapter = W.quests.chapter;
    const from = questOf(state.finished ?? state.started ?? state.shown);
    Object.assign(state, { finished: null, started: null, step: null, notYet: null });
    W.coach.outline(null);
    if (from && chapter.includes(from)) {
      state.shown = chapter.slice(chapter.indexOf(from) + 1).find((q) => !state.skippedNow.has(q.id))?.id ?? null;
    } else if (from && from.id === state.shown) state.shown = null;
    if (!questOf(state.shown)) { state.shown = null; suggestNow(); }
    drawNote();
  };
  const start = (quest) => {
    Object.assign(state, { finished: null, started: quest.id, step: null, notYet: null, noteOpen: true });
    if (W.quests.chapter.includes(quest)) state.shown = quest.id;
    drawNote();
    followNext();
  };
  /* Done ✔: the files are checked now. Done: recorded (rank, tools), stamped, Try it offered. Not yet: said so. */
  const finish = (quest) => {
    if (!quest.done(state.facts)) {
      state.notYet = quest.id;
      say(`Not yet: ${quest.aim}`);
      drawNote();
      return;
    }
    W.profile.update((value) => W.quests.record(value, [quest.id], state.suggestions));
    W.celebrate.quest(quest);
    Object.assign(state, { finished: quest.id, started: null, step: null, notYet: null });
    W.coach.outline(null);
    drawNote();
  };
  const notYet = (quest) => state.notYet === quest.id;

  /* Following a quest one step at a time, for editor/elements/workshop/note.html. */
  const followPanel = (quest, heading) => {
    const index = stepOf(quest);
    const step = quest.steps[index];
    const last = index === quest.steps.length - 1;
    return {
      heading, aim: quest.aim, index, total: quest.steps.length, say: step.say,
      back: index > 0 ? () => goTo(index - 1) : null,
      done: last ? () => finish(quest) : null,
      next: last ? null : () => goTo(index + 1),
      allSteps, toggleAll: () => { allSteps = !allSteps; drawNote(); },
      sample: sample(step), notYet: notYet(quest),
      steps: allSteps ? quest.steps.map((other, i) => ({ say: other.say, current: i === index, go: () => goTo(i) })) : null,
    };
  };
  /* Outline what the shown step is about. */
  const followNext = () => {
    const quest = following();
    if (!quest || !quest.steps?.length) return;
    W.coach.outline(quest.steps[stepOf(quest)].target);
  };

  /* ▶ Try it: a play test right at what the quest built. */
  const tryIt = (quest) => {
    const facts = state.facts;
    const path = quest?.tryAt ? quest.tryAt({ facts, path: pathOfKey, usedAt }) : null;
    Editor.app.play(path ?? undefined);
    if (path && path !== state.keyToPath.get(facts.start)) say("Play starts right at what you built, skipping what comes before it.");
  };

  const drawNote = () => {
    if (!$(".ws-note") || !state.facts) return;
    const p = profile();
    const facts = state.facts;
    const chapterIndex = (quest) => W.quests.chapter.indexOf(quest) + 1;
    const heading = (quest) => (W.quests.chapter.includes(quest) ? `Quest ${chapterIndex(quest)} of ${W.quests.chapter.length} · ${quest.teaches}` : quest.teaches ?? "");
    const finished = questOf(state.finished);
    const followed = !finished && following()?.steps?.length ? following() : null;
    document.getElementById("workshop").classList.toggle("following", Boolean(followed));
    const skip = (q) => () => {
      W.profile.update((value) => W.quests.skip(value, q.id));
      state.skippedNow.add(q.id);
      say(`Skipped: ${q.aim}`);
      advance();
    };
    const model = { meter: meter(), open: state.noteOpen, toggle: () => { state.noteOpen = !state.noteOpen; drawNote(); } };
    if (finished) model.finished = { heading: heading(finished), aim: finished.aim, tryIt: () => tryIt(finished), next: advance };
    else if (followed) model.follow = { ...followPanel(followed, heading(followed)), chapter: W.quests.chapter.includes(followed), skip: skip(followed), stop: advance };
    else if (questOf(state.shown)) {
      const quest = questOf(state.shown);
      model.shown = { heading: heading(quest), aim: quest.aim, start: () => start(quest), skip: skip(quest) };
    } else {
      model.suggest = {
        rank: W.profile.rank(p), allUnlocked: W.tools.allUnlocked(p),
        play: () => Editor.app.play(), again: () => { suggestNow(); drawNote(); },
        list: state.suggestions.map((s) => ({
          aim: s.aim, notYet: notYet(s),
          start: s.steps?.length ? () => start(s) : null,
          go: s.steps?.length ? null : () => { const path = s.tryAt ? s.tryAt({ facts, path: pathOfKey, usedAt }) : null; if (path) reveal(path); },
          done: s.steps?.length ? null : () => finish(s),
          notNow: () => { state.hidden.set(s.id, s.fingerprint); suggestNow(); drawNote(); },
        })),
      };
    }
    show(".ws-note", "note", { model });
    W.coach.again();
  };

  /* ---------- the quest log: every quest, done, skipped or not yet ---------- */
  const questLog = () => {
    const p = profile(), facts = state.facts;
    const status = (q) => (q.done(facts) ? (p.questsDone.includes(q.id) ? "done" : "ready") : state.skippedNow.has(q.id) ? "skipped" : "missing");
    const WORDS = { done: "Done.", ready: "Your game does this: press Done ✔ on the quest to complete it.", skipped: "Skipped.", missing: "Not yet." };
    const MARK = { done: "✔", ready: "✔", skipped: "⏭", missing: "○" };
    const row = (q, label) => {
      const st = status(q);
      return {
        status: st, mark: MARK[st], label, aim: q.aim, words: WORDS[st],
        action: st === "done" ? "▶ Try it" : st === "ready" ? "Open it" : "Start",
        run: st === "done" ? () => { closeSheet(); tryIt(q); } : () => { closeSheet(); start(q); },
      };
    };
    const chapter = W.quests.chapter, teaching = W.quests.teaching;
    const count = (list) => list.filter((q) => status(q) === "done").length;
    openSheet("Quests", Editor.ui.mount("workshop/quest-log", {
      summary: `First chapter: ${count(chapter)} of ${chapter.length} done · Teaching quests: ${count(teaching)} of ${teaching.length} done · Rank: ${W.profile.rank(p)}`,
      groups: [
        { title: "First chapter", rows: chapter.map((q, i) => row(q, `Quest ${i + 1} · ${q.teaches}`)) },
        { title: "Teaching quests", rows: teaching.map((q) => row(q, q.teaches)) },
      ],
    }));
  };

  const pathOfKey = (key) => (key ? state.keyToPath.get(key) ?? null : null);
  /* The document where an entity is used in a given way, for Try it: "the place where the item is given". */
  const usedAt = (kind, key, how) => {
    if (!key) return null;
    const ref = Editor.refs.entity(kind, key)?.uses?.[how]?.find((use) => !use.dynamic);
    return ref?.at?.path ?? pathOfKey(key);
  };

  /* ---------- after every check ---------- */

  const marks = (model, problems) => {
    const counts = new Map();
    for (const p of problems) if (p.where) counts.set(p.where, (counts.get(p.where) ?? 0) + 1);
    const docs = Editor.app.documents();
    for (const item of model.cards) {
      if (!item.path) continue;
      item.problems = counts.get(item.path) ?? 0;
      const doc = docs.get(item.path);
      const plain = doc && !doc.error && !Editor.app.isGame(item.path) && !doc.body.trim()
        && Object.keys(doc.meta).every((key) => ["type", "name", "step"].includes(Engine.norm(key)));
      if (plain) item.marks.push("new");
    }
  };

  const refresh = () => {
    if (!state.built || document.getElementById("workshop").hidden) return;
    const library = Editor.app.library();
    const docs = Editor.app.documents();
    const problems = Engine.problems.list;
    state.keyToPath = new Map([...docs.keys()].map((path) => [Editor.app.isGame(path) ? Engine.START_FILE : W.board.keyOf(path), path]));
    state.model = W.board.model(docs, Editor.refs, library, Editor.drafts.list());
    marks(state.model, problems);
    state.placed = W.board.place(W.board.layout(state.model.cards, state.model.strings));
    state.facts = W.facts(Editor.refs, library, problems);
    state.health = W.health(state.facts);

    /* The note is set from the files only when a game opens; after that it moves only when the author acts. */
    if (state.fresh) Object.assign(state, { finished: null, started: null, step: null, notYet: null });
    if (state.fresh || (state.shown === undefined)) settle();
    /* Badges: stamped when the game gains one while being edited; not when it is opened with them. */
    const has = new Set(W.badges.earnedBy(state.facts));
    if (!state.fresh && state.badges) {
      const gained = [...has].filter((id) => !state.badges.has(id));
      for (const id of W.badges.worthCelebrating(gained)) W.celebrate.badge(W.badges.get(id));
    }
    state.badges = has;
    state.fresh = false;

    drawBoard();
    drawNote();
    followNext();
    buttons();
    /* A card open while its document changed elsewhere (undo, the advanced editor): draw it again. */
    if (state.sheet?.path && !state.writing) {
      const now = textOf(state.sheet.path);
      if (now === null) closeSheet();
      else if (now !== state.sheet.known) { state.sheet.known = now; state.sheet.view?.redraw(); }
    }
  };

  /* ---------- show, hide, open ---------- */

  const build = () => {
    if (state.built) return;
    state.built = true;
    buttons();
    const viewport = $(".ws-viewport");
    viewport.append(zoomControls());
    /* The board element takes the place of the empty one first, so pan and zoom move it. */
    W.board.draw($(".board"), { cards: [], strings: [] }, { width: 1, height: 1, grid: new Map(), unreachedRow: null, drawerTop: null }, {});
    state.camera = W.board.camera(viewport, $(".board"));
    addEventListener("keydown", (event) => {
      if (document.getElementById("workshop").hidden || event.key !== "Escape") return;
      if (document.querySelector(".ws-picker[open]")) { document.querySelector(".ws-picker[open]").close(); return; }
      if (document.querySelector(".ws-menu")) { document.querySelector(".ws-menu").remove(); return; }
      closeMore();
      closeSheet();
    });
    addEventListener("resize", () => { if (!document.getElementById("workshop").hidden && currentView() === "board" && !state.sheet) state.camera.apply(); });
    W.profile.onChange(() => refresh());
  };

  Object.assign(W, {
    show: () => { build(); buttons(); refresh(); },
    hide: () => { closeSheet({ stay: true }); closeMore(); W.coach.outline(null); },
    refresh,
    flip,
    reveal,
    /* The board's lower part, where the picker opens so the quest above stays in view. */
    host: () => document.getElementById("workshop"),
    /* A game was opened: start again from what it already holds. */
    opened: () => {
      closeSheet({ stay: true });
      Object.assign(state, { drafts: new Map(), hidden: new Map(), started: null, step: null, finished: null, notYet: null, highlight: null, fresh: true, fitted: false, skippedNow: new Set() });
    },
    state,
    /* The card open now, for what is read from it ("its price"). */
    currentCard: () => state.sheet?.path ?? null,
    /* Draw the open card again, after a pin changed its own shape (a pull asking for a number, a new tag). */
    redrawCard: () => state.sheet?.view?.redraw(),
  });

  Editor.app?.onCheck?.(() => refresh());
  /* app.js is loaded after this file: wire the check once it is there. */
  addEventListener("DOMContentLoaded", () => Editor.app?.onCheck?.(() => refresh()), { once: true });
})();
