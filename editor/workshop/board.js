/* The corkboard on screen (spec US1, research R4): cards placed from layout.js, string drawn between them in one
   decorative SVG layer, and the board moved by a single transform, so panning never re-lays anything out.
   One finger drags, two fingers pinch, the wheel zooms, arrow keys pan, + and − zoom, 0 fits. Below the zoom where
   a card would be smaller than 44 px, a tap zooms in instead of opening. The Stack view lists the same cards as a
   pile, with their strings as chips: the same information in words, for one hand and for screen readers. */
(() => {
  const h = (...args) => Editor.h(...args);
  const SVG = "http://www.w3.org/2000/svg";
  const CARD_W = 168, CARD_H = 88, UNIT_X = 208, UNIT_Y = 136, MARGIN = 28;
  const TAP_MIN = 44 / CARD_H; /* below this zoom a card is too small to tap */
  const STACK_ORDER = ["game", "place", "scene", "section", "item", "stat", "lore", "list", "page", "pile"];
  const GROUP_WORDS = { game: "The game", place: "Places", scene: "Scenes", section: "Sections", item: "Items", stat: "Stats", lore: "Lore", list: "Lists", page: "Pages", pile: "Piles to draw from" };
  const CHIP_WORDS = {
    both: ["Leads to", "Leads to"], oneway: ["One-way to", "One-way from"], start: ["Play starts at", "Play starts here, from"],
    entrance: ["Its entrance is", "Entrance of"], joined: ["Goes to", "Reached from"], choices: ["Offers", "Offered by"], draw: ["Draws from", "Drawn by"],
  };

  const card = (item, options) => {
    const { KIND_WORDS, KIND_ICON } = Editor.workshop.card;
    const marks = [];
    if (item.marks.includes("draft")) marks.push(h("span", { className: "ws-mark" }, "Unfinished"));
    if (item.marks.includes("new")) marks.push(h("span", { className: "ws-mark" }, "New"));
    if (item.marks.includes("broken")) marks.push(h("span", { className: "ws-mark bad" }, "Cannot be read"));
    if (item.problems) marks.push(h("button", { type: "button", className: "ws-mark bad ws-problem", "aria-label": `${item.problems} problem${item.problems === 1 ? "" : "s"} in ${item.title}: show where`,
      onclick: (event) => { event.stopPropagation(); options.onProblem?.(item); } }, `⚠ ${item.problems}`));
    return h("article", { className: `ws-card kind-${item.kind}${item.lit ? " lit" : ""}${item.dim ? " dim" : ""}`, "data-id": item.id, "data-coach": `card:${item.kind}` },
      h("button", { type: "button", className: "ws-card-button", "aria-label": `${KIND_WORDS[item.kind] ?? item.kind}: ${item.title}${item.excerpt ? `. ${item.excerpt}` : ""}`,
        onclick: (event) => options.onTap?.(item, event) },
        h("span", { className: "ws-card-kind", "aria-hidden": "true" }, `${KIND_ICON[item.kind] ?? "📄"} ${KIND_WORDS[item.kind] ?? item.kind}`),
        h("strong", { className: "ws-card-title" }, item.title),
        item.excerpt ? h("span", { className: "ws-card-excerpt" }, item.excerpt) : null),
      marks.length ? h("div", { className: "ws-marks" }, marks) : null);
  };

  /* ---------- the board ---------- */

  const strings = (model, grid, lit) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("ws-strings");
    const defs = document.createElementNS(SVG, "defs");
    defs.innerHTML = '<marker id="ws-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker>';
    svg.append(defs);
    for (const string of model.strings) {
      const a = grid.get(string.from), b = grid.get(string.to);
      if (!a || !b) continue;
      const x1 = MARGIN + a.x * UNIT_X + CARD_W / 2, y1 = MARGIN + a.y * UNIT_Y + CARD_H / 2;
      const x2 = MARGIN + b.x * UNIT_X + CARD_W / 2, y2 = MARGIN + b.y * UNIT_Y + CARD_H / 2;
      const sag = Math.min(60, Math.hypot(x2 - x1, y2 - y1) / 6);
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", `M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + sag} ${x2},${y2}`);
      path.classList.add("ws-string", `string-${string.kind}`);
      if (lit) path.classList.add(string.from === lit || string.to === lit ? "lit" : "dim");
      if (["oneway", "start", "entrance", "joined", "choices"].includes(string.kind)) path.setAttribute("marker-end", "url(#ws-arrow)");
      svg.append(path);
    }
    return svg;
  };

  /* Draws the board into its element. Returns the size, for fitting. */
  const draw = (boardEl, model, placed, options = {}) => {
    const lit = options.highlight ?? null;
    const near = new Set(lit ? model.strings.filter((s) => s.from === lit || s.to === lit).flatMap((s) => [s.from, s.to]) : []);
    const width = MARGIN * 2 + (placed.width - 1) * UNIT_X + CARD_W, height = MARGIN * 2 + (placed.height - 1) * UNIT_Y + CARD_H;
    const svg = strings(model, placed.grid, lit);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    const labels = [];
    if (placed.unreachedRow !== null) labels.push(h("p", { className: "ws-band", style: `top:${MARGIN + placed.unreachedRow * UNIT_Y - 30}px` }, "Not reached yet"));
    if (placed.drawerTop !== null) labels.push(h("p", { className: "ws-band", style: `top:${MARGIN + placed.drawerTop * UNIT_Y - 30}px` }, "Drawers: items, stats, lore and more"));
    const cards = model.cards.map((item) => {
      const at = placed.grid.get(item.id);
      if (!at) return null;
      const node = card({ ...item, lit: lit && near.has(item.id), dim: lit && !near.has(item.id) && item.id !== lit }, options);
      node.style.left = `${MARGIN + at.x * UNIT_X}px`;
      node.style.top = `${MARGIN + at.y * UNIT_Y}px`;
      return node;
    });
    boardEl.style.width = `${width}px`;
    boardEl.style.height = `${height}px`;
    boardEl.replaceChildren(svg, ...labels, ...cards.filter(Boolean));
    return { width, height };
  };

  /* Pan and zoom of one viewport. */
  const camera = (viewport, boardEl, onChange) => {
    const view = { x: 0, y: 0, scale: 1, width: 1, height: 1 };
    const apply = () => {
      boardEl.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
      viewport.classList.toggle("ws-too-small", view.scale < TAP_MIN);
      onChange?.(view);
    };
    const zoomAt = (factor, cx, cy) => {
      const scale = Math.min(1.6, Math.max(0.15, view.scale * factor));
      const k = scale / view.scale;
      view.x = cx - (cx - view.x) * k;
      view.y = cy - (cy - view.y) * k;
      view.scale = scale;
      apply();
    };
    const fit = () => {
      const box = viewport.getBoundingClientRect();
      const scale = Math.min(1, (box.width - 16) / view.width, (box.height - 16) / view.height);
      view.scale = Math.max(0.15, scale);
      view.x = (box.width - view.width * view.scale) / 2;
      view.y = Math.max(8, (box.height - view.height * view.scale) / 2);
      apply();
    };
    const centre = (x, y, scale = Math.max(view.scale, 0.8)) => {
      const box = viewport.getBoundingClientRect();
      view.scale = scale;
      view.x = box.width / 2 - x * scale;
      view.y = box.height / 2 - y * scale;
      apply();
    };

    const pointers = new Map();
    let moved = false, pinch = null, last = null;
    viewport.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".ws-zoom")) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) { moved = false; last = { x: event.clientX, y: event.clientY }; }
      if (pointers.size === 2) {
        const [p, q] = [...pointers.values()];
        pinch = { distance: Math.hypot(p.x - q.x, p.y - q.y), scale: view.scale };
      }
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const box = viewport.getBoundingClientRect();
      if (pointers.size === 2 && pinch) {
        const [p, q] = [...pointers.values()];
        const distance = Math.hypot(p.x - q.x, p.y - q.y);
        moved = true;
        zoomAt((pinch.scale * distance) / pinch.distance / view.scale, (p.x + q.x) / 2 - box.left, (p.y + q.y) / 2 - box.top);
        return;
      }
      if (!last) return;
      const dx = event.clientX - last.x, dy = event.clientY - last.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) {
        viewport.setPointerCapture?.(event.pointerId);
        /* A drag of the board is not a text selection: drop what the press began to select. */
        viewport.ownerDocument.getSelection()?.removeAllRanges();
      }
      moved = true;
      view.x += dx;
      view.y += dy;
      last = { x: event.clientX, y: event.clientY };
      apply();
    });
    const up = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!pointers.size) last = null;
    };
    /* While the board is held, no text starts to be selected, here or where the mouse goes. */
    viewport.ownerDocument.addEventListener("selectstart", (event) => { if (pointers.size && viewport.isConnected) event.preventDefault(); });
    viewport.addEventListener("pointerup", up);
    viewport.addEventListener("pointercancel", up);
    /* A drag is not a tap. */
    viewport.addEventListener("click", (event) => { if (moved) { event.stopPropagation(); event.preventDefault(); moved = false; } }, true);
    viewport.addEventListener("wheel", (event) => {
      event.preventDefault();
      const box = viewport.getBoundingClientRect();
      zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - box.left, event.clientY - box.top);
    }, { passive: false });
    viewport.addEventListener("keydown", (event) => {
      if (event.target !== viewport) return;
      const box = viewport.getBoundingClientRect();
      const step = 48;
      const keys = {
        ArrowLeft: () => { view.x += step; apply(); }, ArrowRight: () => { view.x -= step; apply(); },
        ArrowUp: () => { view.y += step; apply(); }, ArrowDown: () => { view.y -= step; apply(); },
        "+": () => zoomAt(1.2, box.width / 2, box.height / 2), "=": () => zoomAt(1.2, box.width / 2, box.height / 2),
        "-": () => zoomAt(1 / 1.2, box.width / 2, box.height / 2), 0: fit,
      };
      if (keys[event.key]) { event.preventDefault(); keys[event.key](); }
    });

    return {
      view, fit, zoomAt, centre, apply,
      size: (width, height) => { view.width = width; view.height = height; },
      tooSmall: () => view.scale < TAP_MIN,
      /* Where a card's centre is on the board, for centring on it. */
      cardCentre: (at) => ({ x: MARGIN + at.x * UNIT_X + CARD_W / 2, y: MARGIN + at.y * UNIT_Y + CARD_H / 2 }),
      tapZoom: (event) => {
        const box = viewport.getBoundingClientRect();
        zoomAt(TAP_MIN / view.scale * 1.25, event.clientX - box.left, event.clientY - box.top);
      },
    };
  };

  /* ---------- the stack ---------- */

  const stack = (host, model, options = {}) => {
    const byId = new Map(model.cards.map((item) => [item.id, item]));
    const groups = STACK_ORDER.map((kind) => [kind, model.cards.filter((item) => item.kind === kind)]).filter(([, items]) => items.length);
    host.replaceChildren(...groups.map(([kind, items]) => h("section", { className: "ws-stack-group" },
      h("h2", {}, GROUP_WORDS[kind] ?? kind),
      h("ul", {}, items.map((item) => {
        const chips = model.strings.filter((s) => s.from === item.id || s.to === item.id).map((s) => {
          const out = s.from === item.id;
          const other = byId.get(out ? s.to : s.from);
          if (!other) return null;
          const [there, back] = CHIP_WORDS[s.kind] ?? ["Linked with", "Linked with"];
          return h("button", { type: "button", className: "ws-chip", onclick: () => options.onTap?.(other) }, `${out ? there : back} ${other.title}`);
        }).filter(Boolean);
        return h("li", {}, card(item, options), chips.length ? h("div", { className: "ws-chips" }, chips) : null);
      })))));
  };

  Object.assign(Editor.workshop.board, { draw, camera, stack, CARD_W, CARD_H, UNIT_X, UNIT_Y, MARGIN, TAP_MIN });
})();
