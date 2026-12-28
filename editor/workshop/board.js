/* The corkboard on screen (spec US1, research R4): cards placed from layout.js, string drawn between them in one
   decorative SVG layer, and the board moved by a single transform, so panning never re-lays anything out.
   One finger drags, two fingers pinch, the wheel zooms, arrow keys pan, + and − zoom, 0 fits. Below the zoom where
   a card would be smaller than 44 px, a tap zooms in instead of opening. The Stack view lists the same cards as a
   pile, with their strings as chips: the same information in words, for one hand and for screen readers.
   The board, its cards and the stack are drawn by editor/elements/workshop/ (board, board-card, stack). */
(() => {
  const CARD_W = 168, CARD_H = 88, UNIT_X = 208, UNIT_Y = 136, MARGIN = 28;
  const TAP_MIN = 44 / CARD_H; /* below this zoom a card is too small to tap */
  const STACK_ORDER = ["game", "place", "scene", "section", "item", "stat", "lore", "table", "list", "page", "pile"];
  const GROUP_WORDS = { game: "The game", place: "Places", scene: "Scenes", section: "Sections", item: "Items", stat: "Stats", lore: "Lore", table: "Tables", list: "Lists", page: "Pages", pile: "Piles to draw from" };
  const CHIP_WORDS = {
    both: ["Leads to", "Leads to"], oneway: ["One-way to", "One-way from"], start: ["Play starts at", "Play starts here, from"],
    entrance: ["Its entrance is", "Entrance of"], joined: ["Goes to", "Reached from"], choices: ["Offers", "Offered by"], draw: ["Draws from", "Drawn by"],
  };

  /* ---------- the board ---------- */

  /* The string between cards: a sagging line from centre to centre, with an arrowhead when it goes one way. Cards lie
     on top of the strings, so the line is cut where it leaves the first card and where it reaches the second: its
     arrowhead then sits on the edge of the card it points to, instead of under it. */
  const GAP = 3;
  const inside = ([x, y], at) => {
    const left = MARGIN + at.x * UNIT_X, top = MARGIN + at.y * UNIT_Y;
    return x > left - GAP && x < left + CARD_W + GAP && y > top - GAP && y < top + CARD_H + GAP;
  };
  const quad = (p0, p1, p2, t) => [0, 1].map((i) => (1 - t) * (1 - t) * p0[i] + 2 * (1 - t) * t * p1[i] + t * t * p2[i]);
  /* Where the curve crosses a card's edge: the last t (from the start) or first t (from the end) still inside it. */
  const edge = (p0, p1, p2, at, fromEnd) => {
    let lo = fromEnd ? 0.5 : 0, hi = fromEnd ? 1 : 0.5;
    if (!inside(quad(p0, p1, p2, fromEnd ? lo : hi), at)) {
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (inside(quad(p0, p1, p2, mid), at) === fromEnd) hi = mid; else lo = mid;
      }
      return fromEnd ? hi : lo;
    }
    return fromEnd ? 1 : 0;
  };
  const strings = (model, grid, lit) => model.strings.flatMap((string) => {
    const a = grid.get(string.from), b = grid.get(string.to);
    if (!a || !b) return [];
    const x1 = MARGIN + a.x * UNIT_X + CARD_W / 2, y1 = MARGIN + a.y * UNIT_Y + CARD_H / 2;
    const x2 = MARGIN + b.x * UNIT_X + CARD_W / 2, y2 = MARGIN + b.y * UNIT_Y + CARD_H / 2;
    const sag = Math.min(60, Math.hypot(x2 - x1, y2 - y1) / 6);
    const p0 = [x1, y1], p1 = [(x1 + x2) / 2, (y1 + y2) / 2 + sag], p2 = [x2, y2];
    /* The piece of the curve between the two cards (t0 to t1), as a curve of its own. */
    const t0 = a === b ? 0 : edge(p0, p1, p2, a, false), t1 = a === b ? 1 : edge(p0, p1, p2, b, true);
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const [s, c, e] = t0 < t1 ? [quad(p0, p1, p2, t0), lerp(lerp(p0, p1, t0), lerp(p1, p2, t0), t1), quad(p0, p1, p2, t1)] : [p0, p1, p2];
    const n = (v) => Math.round(v * 10) / 10;
    return [{
      d: `M${n(s[0])},${n(s[1])} Q${n(c[0])},${n(c[1])} ${n(e[0])},${n(e[1])}`,
      cls: `ws-string string-${string.kind}${lit ? (string.from === lit || string.to === lit ? " lit" : " dim") : ""}`,
      arrow: ["oneway", "start", "entrance", "joined", "choices"].includes(string.kind),
    }];
  });

  /* Draws the board into its element (editor/elements/workshop/board.html, in place of the empty one the first time).
     Returns the size, for fitting. */
  const draw = (boardEl, model, placed, options = {}) => {
    const lit = options.highlight ?? null;
    const near = new Set(lit ? model.strings.filter((s) => s.from === lit || s.to === lit).flatMap((s) => [s.from, s.to]) : []);
    const width = MARGIN * 2 + (placed.width - 1) * UNIT_X + CARD_W, height = MARGIN * 2 + (placed.height - 1) * UNIT_Y + CARD_H;
    const bands = [];
    if (placed.unreachedRow !== null) bands.push({ top: MARGIN + placed.unreachedRow * UNIT_Y - 30, text: "Not reached yet" });
    if (placed.drawerTop !== null) bands.push({ top: MARGIN + placed.drawerTop * UNIT_Y - 30, text: "Drawers: items, stats, lore and more" });
    const cards = model.cards.flatMap((item) => {
      const at = placed.grid.get(item.id);
      if (!at) return [];
      return [{ item: { ...item, lit: lit && near.has(item.id), dim: lit && !near.has(item.id) && item.id !== lit }, options, style: `left: ${MARGIN + at.x * UNIT_X}px; top: ${MARGIN + at.y * UNIT_Y}px;` }];
    });
    const board = { width, height, strings: strings(model, placed.grid, lit), bands, cards };
    let el = Editor.ui.instance(boardEl);
    if (!el || el.root !== boardEl) {
      const node = Editor.ui.mount("workshop/board", { board });
      boardEl.replaceWith(node);
      el = Editor.ui.instance(node);
    } else el.update({ board });
    el.root.style.width = `${width}px`;
    el.root.style.height = `${height}px`;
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

  /* What the stack shows (editor/elements/workshop/stack.html): the cards by kind, each with its strings as chips. */
  const stack = (model, options = {}) => {
    const byId = new Map(model.cards.map((item) => [item.id, item]));
    const groups = STACK_ORDER.map((kind) => [kind, model.cards.filter((item) => item.kind === kind)]).filter(([, items]) => items.length);
    return {
      groups: groups.map(([kind, items]) => ({
        title: GROUP_WORDS[kind] ?? kind,
        items: items.map((item) => ({
          card: { item, options },
          chips: model.strings.filter((s) => s.from === item.id || s.to === item.id).flatMap((s) => {
            const out = s.from === item.id;
            const other = byId.get(out ? s.to : s.from);
            if (!other) return [];
            const [there, back] = CHIP_WORDS[s.kind] ?? ["Linked with", "Linked with"];
            return [{ text: `${out ? there : back} ${other.title}`, tap: () => options.onTap?.(other) }];
          }),
        })),
      })),
    };
  };

  Object.assign(Editor.workshop.board, { draw, camera, stack, CARD_W, CARD_H, UNIT_X, UNIT_Y, MARGIN, TAP_MIN });
})();
