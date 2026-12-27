/* Workshop mode's shell (specs/004-workshop-mode/contracts/shell.md): the top bar, the board or the stack, the
   sticky note with the quest and the health meter, and the sheets (a card's writing side, a new card, more tools,
   the profile, badges, health). After every check of the game (Editor.app.onCheck) it works out the board, the
   facts, health, quests and badges again from the files, and records in the author profile what the author has
   just done: quests completed during this session, and badges.
   Quests a game already satisfies when it is opened are shown as done but not recorded: opening a finished game
   is not doing its quests. Badges it already meets are added to the drawer quietly, without a celebration. */
(() => {
  const h = (...args) => Editor.h(...args);
  const W = Editor.workshop;
  const $ = (selector) => document.querySelector(`#workshop ${selector}`);

  const state = {
    built: false, camera: null, fitted: false, model: null, placed: null, facts: null, health: null,
    sheet: null, /* { path, view, known } when a card is open; { other: true } for other sheets */
    drafts: new Map(), hidden: new Map(), started: null, step: null, justDone: null, highlight: null,
    baseline: null, fresh: true, noteOpen: true, keyToPath: new Map(), suggestions: [], writing: false,
  };

  const profile = () => W.profile.get();
  const lending = () => {
    if (state.started) return W.quests.get(state.started) ?? state.suggestions.find((s) => s.id === state.started) ?? null;
    return state.facts ? W.quests.current(state.facts, profile()) : null;
  };
  const offered = () => W.tools.offered(profile(), lending());
  const textOf = (path) => { const doc = Editor.app.documents().get(path); return doc ? Editor.writeDocument(doc) : null; };
  const say = (text) => { const node = document.getElementById("ws-say"); if (node) node.textContent = text; };
  const titleOf = (path) => Editor.app.titleOfDoc(path, Editor.app.documents().get(path));

  /* ---------- the top bar ---------- */

  const button = (label, onclick, extra = {}) => h("button", { type: "button", onclick, ...extra }, label);
  const more = () => {
    const box = $(".ws-more");
    const open = box.hidden;
    box.hidden = !open;
    $(".ws-more-toggle").setAttribute("aria-expanded", String(open));
    if (open) box.querySelector("button")?.focus();
  };
  const closeMore = () => { const box = $(".ws-more"); if (box && !box.hidden) { box.hidden = true; $(".ws-more-toggle").setAttribute("aria-expanded", "false"); } };

  const buildTop = () => {
    const viewLabel = () => (currentView() === "stack" ? "▦ Board" : "☰ Stack");
    const top = $(".ws-top");
    top.replaceChildren(
      button(document.getElementById("save").textContent, () => Editor.app.save(), { className: "main ws-save" }),
      button("↶", () => Editor.app.undo(), { className: "ws-undo", "aria-label": "Undo", title: "Undo (Ctrl+Z)" }),
      button("↷", () => Editor.app.redo(), { className: "ws-redo wide-only", "aria-label": "Redo", title: "Redo (Ctrl+Y)" }),
      button("▶ Play", () => Editor.app.play(), { "data-coach": "play" }),
      button("+ New card", () => newCardSheet(), { className: "ws-new-card", "data-coach": "new-card" }),
      h("span", { className: "grow" }),
      button(viewLabel(), () => toggleView(), { className: "ws-view wide-only" }),
      button("🏅 Badges", () => badgesSheet(), { className: "wide-only", "data-drawer": "" }),
      button("Advanced editor", () => toAdvanced(), { className: "wide-only" }),
      button("⋯", more, { className: "ws-more-toggle", "aria-label": "More", "aria-expanded": "false", "data-drawer": "" }),
      h("div", { className: "ws-more", hidden: true },
        button("↷ Redo", () => { closeMore(); Editor.app.redo(); }, { className: "narrow-only" }),
        button("🏅 Badges", () => { closeMore(); badgesSheet(); }, { className: "narrow-only" }),
        button("Your profile", () => { closeMore(); profileSheet(); }),
        /* The three ways to look at the game, as one choice. */
        h("p", { className: "ws-more-title", id: "ws-more-views" }, "View"),
        h("div", { className: "ws-more-group", role: "group", "aria-labelledby": "ws-more-views" },
          button("🧷 Workshop board", () => { closeMore(); setView("board"); }, { className: "ws-view-choice", "data-view": "board", "aria-pressed": "false" }),
          button("☰ Workshop stack", () => { closeMore(); setView("stack"); }, { className: "ws-view-choice", "data-view": "stack", "aria-pressed": "false" }),
          button("Advanced editor", () => { closeMore(); toAdvanced(); }, { className: "ws-view-choice", "data-view": "advanced", "aria-pressed": "false" })),
        h("p", { className: "ws-more-title", id: "ws-more-game" }, "Game"),
        h("div", { className: "ws-more-group", role: "group", "aria-labelledby": "ws-more-game" },
          button("Open folder", () => { closeMore(); Editor.app.openFolder(); }),
          button("Open ZIP", () => { closeMore(); Editor.app.openZip(); }),
          button("New game", () => { closeMore(); Editor.app.newGame({ workshop: true }); }))));
  };
  const buttons = () => {
    const undo = $(".ws-undo"), redo = $(".ws-redo");
    if (undo) undo.disabled = !Editor.history.canUndo;
    if (redo) redo.disabled = !Editor.history.canRedo;
    const save = $(".ws-save");
    if (save) save.textContent = document.getElementById("save").textContent;
    for (const node of document.querySelectorAll("#workshop .ws-view")) node.textContent = currentView() === "stack" ? "▦ Board" : "☰ Stack";
    for (const node of document.querySelectorAll("#workshop .ws-view-choice")) node.setAttribute("aria-pressed", String(node.dataset.view === currentView()));
  };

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
    const viewport = $(".ws-viewport"), stackEl = $(".ws-stack");
    const view = currentView();
    viewport.hidden = view === "stack";
    stackEl.hidden = view !== "stack";
    const options = { onTap: tap, onProblem: problem, highlight: state.highlight };
    if (view === "stack") W.board.stack(stackEl, state.model, options);
    else {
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
  const zoomControls = () => h("div", { className: "ws-zoom" },
    button("Fit", () => state.camera.fit(), { "aria-label": "Fit the whole board" }),
    button("+", () => { const b = $(".ws-viewport").getBoundingClientRect(); state.camera.zoomAt(1.2, b.width / 2, b.height / 2); }, { "aria-label": "Zoom in" }),
    button("−", () => { const b = $(".ws-viewport").getBoundingClientRect(); state.camera.zoomAt(1 / 1.2, b.width / 2, b.height / 2); }, { "aria-label": "Zoom out" }));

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
    const sheet = sheetEl();
    sheet.hidden = false;
    sheet.classList.toggle("ws-card-sheet", Boolean(card));
    if (title) sheet.replaceChildren(h("div", { className: "ws-sheet-head" }, h("h2", {}, title), button("Close", closeSheet)), content);
    else sheet.replaceChildren(content);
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
    sheet.replaceChildren();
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
    pick: (options) => W.pick(options),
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
    const host = h("div", { className: "ws-card-host" });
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
    ["lore", "Lore", "Something the player learns"], ["page", "Page", "Plain text: a note, or a choice"],
  ];
  const newCardSheet = (chosen = null) => {
    const open = offered();
    const kinds = CARD_KINDS.filter(([kind]) => open.has(W.tools.CARD_TOOL[kind]));
    if (!chosen) {
      openSheet("A new card", h("div", { className: "ws-kinds" },
        kinds.map(([kind, label, explain]) => h("button", { type: "button", className: `ws-kind-choice kind-${kind}`, "data-coach": `kind:${kind}`, onclick: () => newCardSheet(kind) },
          h("span", { "aria-hidden": "true" }, W.card.KIND_ICON[kind]), h("strong", {}, label), h("small", {}, explain))),
        h("button", { type: "button", className: "ws-kind-choice", onclick: () => moreToolsSheet() }, h("strong", {}, "More tools…"), h("small", {}, "Kinds of card you have not unlocked yet"))));
      return;
    }
    const [, label] = CARD_KINDS.find(([kind]) => kind === chosen);
    const name = h("input", { type: "text", placeholder: `Name of the ${label.toLowerCase()}`, "aria-label": `Name of the ${label.toLowerCase()}` });
    const make = () => {
      const text = name.value.trim();
      if (!text) { name.focus(); return; }
      const made = W.newDocument(chosen, text);
      Editor.app.createDocument(made.path, made.doc, `Created the ${label.toLowerCase()} ${text}`);
      closeSheet({ stay: true });
      flip(made.path);
      sheetEl().querySelector(".ws-text")?.focus();
    };
    name.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); make(); } };
    openSheet(`A new ${label.toLowerCase()}`, h("div", { className: "ws-new-card-form" }, name,
      h("div", { className: "ws-row" }, button("Back", () => newCardSheet()), button("Done", make, { className: "main" }))));
  };

  /* More tools…: what is locked, with Show me and I know this. */
  const moreToolsSheet = () => {
    const open = W.tools.unlocked(profile());
    const locked = W.tools.list.filter((tool) => !open.has(tool.id));
    openSheet("More tools", locked.length ? h("ul", { className: "ws-tools" }, locked.map((tool) => h("li", {},
      h("strong", {}, tool.label), h("p", {}, tool.explain),
      h("div", { className: "ws-row" },
        tool.quest ? button("Show me", () => { state.started = tool.quest; state.step = null; state.justDone = null; closeSheet(); drawNote(); followNext(); }) : null,
        button("I know this", () => { W.profile.unlock([tool.id]); moreToolsSheet(); say(`${tool.label} unlocked.`); }))))) : h("p", {}, "Every tool is unlocked."));
  };

  const profileSheet = () => {
    const p = profile();
    const open = W.tools.unlocked(p);
    openSheet("Your profile", h("div", { className: "ws-profile" },
      h("p", { className: "ws-rank" }, `Rank: ${W.profile.rank(p)}`),
      h("p", {}, `Quests done: ${p.questsDone.length}. Skipped: ${p.skipped.length}.`),
      h("p", {}, "Tools you have: ", W.tools.list.filter((tool) => open.has(tool.id)).map((tool) => tool.label).join(", "), "."),
      h("div", { className: "ws-row" },
        button("Unlock everything", () => { W.profile.unlockAll(W.tools.all()); profileSheet(); say("Every tool is unlocked."); }),
        button("Start over", () => {
          if (!confirm("This resets your rank, tools and badges in this browser. Your games are not changed. Continue?")) return;
          W.profile.startOver();
          W.profile.update((value) => { value.mode = "workshop"; });
          state.baseline = null;
          state.fresh = true;
          profileSheet();
          refresh();
        }))));
  };

  const badgesSheet = () => {
    const p = profile();
    const singles = h("ul", { className: "ws-badges" }, W.badges.singles.map((badge) => {
      const earned = p.badges[badge.id];
      return h("li", { className: earned ? "earned" : "outline" },
        h("span", { className: "ws-badge-mark", "aria-hidden": "true" }, earned ? "🏅" : "○"),
        h("strong", {}, badge.name), h("span", {}, earned ? ` Earned in ${earned.game || "a game"} on ${earned.date}.` : ` Not yet: ${badge.hint}`));
    }));
    /* A ladder is one row: how far this game has got, the next step, and every step earned so far. */
    const { count } = W.badges;
    const ladders = h("ul", { className: "ws-badges ws-ladders" }, W.badges.ladders.map((ladder) => {
      const have = state.facts ? ladder.count(state.facts) : 0;
      const top = [...ladder.steps].reverse().find((step) => p.badges[step.id]);
      const next = ladder.steps.find((step) => !p.badges[step.id]);
      const earned = top ? p.badges[top.id] : null;
      return h("li", { className: top ? "earned" : "outline" },
        h("span", { className: "ws-badge-mark", "aria-hidden": "true" }, top ? "🏅" : "○"),
        h("div", {},
          h("strong", {}, top ? top.name : ladder.name),
          h("p", {}, `This game: ${count(have)} ${ladder.what}.`
            + (next ? ` Next at ${count(next.at)}.` : " Every step earned!")
            + (earned ? ` Last step earned in ${earned.game || "a game"} on ${earned.date}.` : "")),
          h("ol", { className: "ws-steps", "aria-label": `${ladder.name} steps` }, ladder.steps.map((step) =>
            h("li", { className: p.badges[step.id] ? "earned" : "", title: step.name },
              h("span", { className: "ws-unseen" }, p.badges[step.id] ? "Earned: " : "Not yet: "), count(step.at))))));
    }));
    openSheet("Badges", h("div", {}, singles, h("h3", { className: "ws-more-title" }, "Milestones"), ladders));
  };

  const healthSheet = () => {
    const result = state.health;
    openSheet(result.percent === null ? "Game health" : `Game health: ${result.percent}%`, h("ul", { className: "ws-health" }, result.checks.map((check) => {
      const words = { pass: "✔ Yes", fail: "✘ Not yet", na: "– Not used yet" }[check.status];
      const path = check.docs.map((key) => state.keyToPath.get(key)).find(Boolean);
      return h("li", { className: `ws-check-${check.status}` },
        h("strong", {}, `${words}: ${check.label}`), h("p", {}, check.say),
        check.status === "fail" && path ? button("Show me", () => reveal(path)) : null);
    })));
  };

  /* ---------- the sticky note: quest, suggestions, health ---------- */

  const meter = () => {
    const result = state.health;
    if (!result) return null;
    if (result.percent === null) return button("A first page. Add a place to stand in.", healthSheet, { className: "ws-meter empty" });
    return button(h("span", {}, `Health ${result.percent}%`), healthSheet, { className: "ws-meter", "aria-label": `Game health ${result.percent} percent: show the checks`, style: `--health:${result.percent}%` });
  };

  /* ---------- following a quest: one step at a time ---------- */

  const sample = (step) => (step.sample ? button(`Use: “${step.sample}”`, () => { if (!W.coach.useSample(step.sample)) say("Tap the text box first, then Use."); }, { className: "ws-sample" }) : null);
  /* The quest being followed, if any: started from the note, or from Show me. */
  const following = () => {
    if (!state.started || !state.facts) return null;
    return W.quests.get(state.started) ?? state.suggestions.find((s) => s.id === state.started) ?? null;
  };
  /* The step shown. Next and Back move it; the files move it forward when they show the step done, but going back
     by hand is kept until the files show something new. */
  const stepOf = (quest) => {
    const { done, next } = W.quests.progress(quest, state.facts);
    const last = quest.steps.length - 1;
    let at = state.step;
    if (!at || at.quest !== quest.id) at = state.step = { quest: quest.id, index: next ?? last, auto: next };
    else if (next !== at.auto) {
      if (next === null) at.index = last;
      else if (next > at.index) at.index = next;
      at.auto = next;
    }
    return { done, index: Math.min(at.index, last) };
  };
  const goTo = (index) => { state.step.index = index; drawNote(); followNext(); };
  let allSteps = false;
  const followPanel = (quest, heading, ending) => {
    const { done, index } = stepOf(quest);
    const step = quest.steps[index];
    const last = index === quest.steps.length - 1;
    return [
      h("p", { className: "ws-quest-number" }, heading),
      h("p", { className: "ws-quest-aim" }, quest.aim),
      h("div", { className: "ws-current-step", "aria-live": "polite" },
        h("small", {}, `Step ${index + 1} of ${quest.steps.length}${done[index] ? " · done ✔" : ""}`),
        h("p", { className: "ws-step-say" }, step.say),
        h("div", { className: "ws-row" },
          index > 0 ? button("← Back", () => goTo(index - 1)) : null,
          last ? null : button("Next step →", () => goTo(index + 1), { className: "main" }),
          button(allSteps ? "Hide steps" : "All steps", () => { allSteps = !allSteps; drawNote(); }, { "aria-expanded": String(allSteps) })),
        done[index] ? null : sample(step),
        last ? h("p", { className: "ws-hint" }, "The last step: the quest ticks itself off as soon as your game does it.") : null),
      allSteps ? h("ol", { className: "ws-steps" }, quest.steps.map((other, i) => h("li", { className: done[i] ? "ws-step-done" : i === index ? "ws-step-next" : "" },
        button(`${done[i] ? "✔ " : ""}${other.say}`, () => goTo(i), { className: "ws-step", "aria-current": i === index ? "step" : null })))) : null,
      quest.explain ? h("details", { className: "ws-why" }, h("summary", {}, "Why this matters"), h("p", {}, quest.explain)) : null,
      ending,
    ];
  };
  /* Outline what the shown step is about. */
  const followNext = () => {
    const quest = following();
    if (!quest || !quest.steps?.length) return;
    const { index } = stepOf(quest);
    W.coach.outline(quest.steps[index].target);
  };

  const drawNote = () => {
    const note = $(".ws-note");
    if (!note || !state.facts) return;
    const p = profile();
    const parts = [];
    const facts = state.facts;
    const chapterIndex = (quest) => W.quests.chapter.indexOf(quest) + 1;
    const followed = !state.justDone && following()?.steps?.length ? following() : null;
    document.getElementById("workshop").classList.toggle("following", Boolean(followed));

    if (state.justDone) {
      const quest = W.quests.get(state.justDone) ?? state.suggestions.find((s) => s.id === state.justDone);
      parts.push(h("p", { className: "ws-quest-done" }, "✔ Done: ", quest?.aim ?? ""),
        h("div", { className: "ws-row" },
          button("▶ Try it", () => { const path = quest?.tryAt ? quest.tryAt({ facts, path: pathOfKey, usedAt }) : null; Editor.app.play(path ?? undefined); if (path && path !== state.keyToPath.get(facts.start)) say("Play starts right at what you built, skipping what comes before it."); }, { className: "main", "data-coach": "try-it" }),
          button("Next", () => { state.justDone = null; drawNote(); })));
    } else if (followed && !W.quests.chapter.includes(followed)) {
      parts.push(...followPanel(followed, followed.teaches,
        button("Stop", () => { state.started = null; state.step = null; W.coach.outline(null); drawNote(); })));
    } else {
      const quest = W.quests.current(facts, p);
      const skip = (q) => button("Skip, I know this", () => {
        W.profile.update((value) => W.quests.skip(value, q.id));
        state.started = null;
        state.step = null;
        W.coach.outline(null);
        say(`Skipped: ${q.aim}`);
        drawNote();
      });
      if (quest && followed === quest) {
        parts.push(...followPanel(quest, `Quest ${chapterIndex(quest)} of ${W.quests.chapter.length} · ${quest.teaches}`, h("div", { className: "ws-row" }, skip(quest))));
      } else if (quest) {
        parts.push(h("p", { className: "ws-quest-number" }, `Quest ${chapterIndex(quest)} of ${W.quests.chapter.length} · ${quest.teaches}`),
          h("p", { className: "ws-quest-aim" }, quest.aim),
          h("div", { className: "ws-row" },
            button("Start", () => { state.started = quest.id; state.step = null; drawNote(); followNext(); }, { className: "main" }),
            skip(quest)));
      } else {
        const list = state.suggestions;
        parts.push(h("p", { className: "ws-quest-number" }, `First chapter complete · Rank: ${W.profile.rank(p)}`));
        if (list.length) parts.push(h("p", {}, "What your game could use next:"), h("ul", { className: "ws-suggestions" }, list.map((s) => h("li", {},
          h("p", {}, s.aim),
          h("div", { className: "ws-row" },
            button("Start", () => {
              if (s.steps?.length) { state.started = s.id; state.step = null; drawNote(); followNext(); return; }
              const path = s.tryAt ? s.tryAt({ facts, path: pathOfKey, usedAt }) : null;
              if (path) reveal(path);
            }, { className: "main" }),
            button("Not now", () => { state.hidden.set(s.id, s.fingerprint); refresh(); }))))));
        else parts.push(h("p", {}, W.tools.list.every((tool) => W.tools.unlocked(p).has(tool.id))
          ? "Nothing is missing, and every tool is yours. Play it, or keep writing."
          : "Nothing is missing. Play it, or keep writing. More tools… under + Pin shows what you can still learn."), button("▶ Play", () => Editor.app.play()));
      }
    }
    const toggle = button(state.noteOpen ? "Hide" : "Quest", () => { state.noteOpen = !state.noteOpen; drawNote(); }, { className: "ws-note-toggle narrow-only", "aria-expanded": String(state.noteOpen) });
    Editor.fill(note, h("div", { className: "ws-note-head" }, meter(), toggle), state.noteOpen ? h("div", { className: "ws-note-body" }, parts) : null);
    W.coach.again();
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

    /* Record what was just done: quests completed during this session, and badges. */
    let p = profile();
    const nameOf = (key) => titleOf(pathOfKey(key) ?? `${key}.md`);
    state.suggestions = W.quests.chapterComplete(state.facts, p) ? W.quests.suggest(state.facts, p, state.hidden, nameOf) : [];
    const doneNow = new Set([...W.quests.chapter, ...W.quests.teaching, ...state.suggestions].filter((q) => q.done(state.facts)).map((q) => q.id));
    if (state.fresh || !state.baseline) { state.baseline = doneNow; }
    else {
      const newly = W.quests.newlyDone(state.facts, p, state.suggestions).filter((id) => !state.baseline.has(id));
      if (newly.length) {
        p = W.profile.update((value) => W.quests.record(value, newly, state.suggestions));
        const shown = newly.find((id) => id === state.started) ?? newly[0];
        state.justDone = shown;
        if (state.started && newly.includes(state.started)) { state.started = null; state.step = null; }
        W.coach.outline(null);
        for (const id of newly) W.celebrate.quest(W.quests.get(id) ?? state.suggestions.find((s) => s.id === id) ?? { aim: id });
      }
      for (const id of doneNow) state.baseline.add(id);
    }
    const earned = W.badges.newlyEarned(state.facts, p);
    if (earned.length) {
      const today = new Date().toISOString().slice(0, 10);
      W.profile.update((value) => { for (const id of earned) value.badges[id] = { game: state.facts.title, date: today }; });
      if (!state.fresh) for (const id of W.badges.worthCelebrating(earned)) W.celebrate.badge(W.badges.get(id));
    }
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
    buildTop();
    const viewport = $(".ws-viewport");
    viewport.append(zoomControls());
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
      Object.assign(state, { drafts: new Map(), hidden: new Map(), started: null, step: null, justDone: null, highlight: null, baseline: null, fresh: true, fitted: false });
    },
    state,
  });

  Editor.app?.onCheck?.(() => refresh());
  /* app.js is loaded after this file: wire the check once it is there. */
  addEventListener("DOMContentLoaded", () => Editor.app?.onCheck?.(() => refresh()), { once: true });
})();
