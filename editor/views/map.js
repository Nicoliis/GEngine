/* The Map view: the places this document links to, centred on it. Clicking a place makes it the centre, so the
   author can walk the game as a player would; the trail of places walked is a row of buttons to step back.
   A bag ("one drawn from events") is one node; clicking it shows each possible destination.
   Places are buttons over a drawing of the links, and the same links are listed in words beside it. */
(() => {
  const { pick } = Engine;
  const { h, button } = Editor.Controls;
  const W = 800, H = 480, R = 175;
  const STYLE = {
    both: { dash: "", arrow: false }, joined: { dash: "2 5", arrow: false }, oneway: { dash: "", arrow: true },
    goes: { dash: "8 5", arrow: true }, entrance: { dash: "", arrow: true, wide: true }, start: { dash: "", arrow: true },
    possible: { dash: "3 4", arrow: true, faint: true },
  };
  /* Words for a link, seen from the centre: [when it leaves the centre, when it arrives] */
  const WORDS = {
    both: ["Connected both ways with", "Connected both ways with"], joined: ["Joined during play with", "Joined during play with"],
    oneway: ["One-way exit to", "One-way exit from"], goes: ["Goes to", "Comes from"], entrance: ["Leads in through", "Is the way into"],
    start: ["Play opens at", "Play opens here, from"], possible: ["May be drawn:", "May be drawn from"],
  };
  const CONDITION_WORDS = { if: "Only if", access: "Can be entered if", hidden: "Hidden while" };

  /* The trail of places walked: going back to a place already on it shortens it, so cycles never grow it. */
  Editor.mapTrail = (trail, id) => (trail.includes(id) ? trail.slice(0, trail.indexOf(id) + 1) : [...trail, id]);

  const walks = new Map(); /* per document key: { centre, trail, expanded } */
  const keyOf = (path) => path.replace(/\.(md|txt)$/i, "").replace(/\/index$/i, "").toLowerCase();

  const render = (doc, ctx) => {
    const home = ctx.isGame ? Engine.START_FILE : keyOf(ctx.path);
    if (!walks.has(home)) walks.set(home, { centre: home, trail: [home], expanded: new Set() });
    const walk = walks.get(home);
    const host = h("div", { className: "map" });

    const draw = () => {
      const graph = ctx.refs.graph;
      const around = graph.around(walk.centre, walk.expanded);
      const node = (id) => around.nodes.find((n) => n.id === id) ?? graph.nodes.get(id) ?? { id, kind: "page", display: id };
      const centre = node(walk.centre);

      /* Which side each neighbour sits on: arriving on the left, leaving on the right, both-way where there is room. */
      const left = [], right = [], members = [];
      const direct = around.links.filter((link) => !link.possible);
      for (const other of around.nodes.filter((n) => n.id !== walk.centre)) {
        if (around.links.some((l) => l.possible && l.to === other.id) && !direct.some((l) => l.from === other.id || l.to === other.id)) { members.push(other); continue; }
        const links = direct.filter((l) => l.from === other.id || l.to === other.id);
        const arrives = links.length > 0 && links.every((l) => l.to === walk.centre && !["both", "joined"].includes(l.kind));
        const leaves = links.length > 0 && links.every((l) => l.from === walk.centre && !["both", "joined"].includes(l.kind));
        (arrives ? left : leaves ? right : left.length < right.length ? left : right).push(other);
      }
      const place = (list, from, to, radius = R) => list.map((n, i) => {
        const angle = (from + ((to - from) * (i + 1)) / (list.length + 1)) * (Math.PI / 180);
        return [n.id, { x: W / 2 + radius * 1.3 * Math.cos(angle), y: H / 2 + radius * Math.sin(angle) }];
      });
      const at = new Map([[walk.centre, { x: W / 2, y: H / 2 }], ...place(left, 250, 110), ...place(right, -70, 70)]);
      for (const member of members) {
        const bag = around.links.find((l) => l.possible && l.to === member.id).from;
        const base = at.get(bag) ?? { x: W / 2, y: H / 2 };
        const siblings = members.filter((m) => around.links.find((l) => l.possible && l.to === m.id).from === bag);
        /* the possible destinations of a bag fan out beyond it, away from the centre */
        const i = siblings.indexOf(member);
        const dx = base.x - W / 2, dy = base.y - H / 2, size = Math.hypot(dx, dy) || 1;
        const [ux, uy] = [dx / size, dy / size];
        const spread = (i - (siblings.length - 1) / 2) * 44;
        const x = base.x + ux * 115 - uy * spread, y = base.y + uy * 70 + ux * spread;
        at.set(member.id, { x: Math.min(W - 70, Math.max(70, x)), y: Math.min(H - 18, Math.max(18, y)) });
      }

      /* The drawing: lines and arrowheads only */
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = `<defs><marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>`;
      for (const link of around.links) {
        const a = at.get(link.from), b = at.get(link.to);
        if (!a || !b) continue;
        const style = STYLE[link.kind] ?? STYLE.both;
        const shrink = 0.82;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        Object.entries({
          x1: mx + (a.x - mx) * shrink, y1: my + (a.y - my) * shrink, x2: mx + (b.x - mx) * shrink, y2: my + (b.y - my) * shrink,
          class: `link ${link.kind}${style.faint ? " faint" : ""}`, "stroke-dasharray": style.dash, "stroke-width": style.wide ? 3.5 : 2,
          ...(style.arrow ? { "marker-end": "url(#map-arrow)" } : {}),
        }).forEach(([key, value]) => value !== "" && line.setAttribute(key, value));
        svg.append(line);
        if (link.label && link.kind === "goes") {
          const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
          Object.entries({ x: mx, y: my - 6, class: "link-label", "text-anchor": "middle" }).forEach(([key, value]) => text.setAttribute(key, value));
          text.textContent = link.label;
          svg.append(text);
        }
      }

      const relation = (other) => {
        const link = direct.find((l) => l.from === other.id || l.to === other.id) ?? around.links.find((l) => l.to === other.id);
        if (!link) return "";
        const words = (WORDS[link.kind] ?? ["Linked with", "Linked with"])[link.from === walk.centre ? 0 : 1];
        return `${words} here${link.label ? `, by "${link.label}"` : ""}`;
      };
      const marks = (n) => [n.reachable === false && "Unreachable", n.deadEnd && "No way onward"].filter(Boolean);
      const icon = { bag: "🎲 ", dynamic: "❔ ", game: "⭐ ", more: "" };

      const nodes = [...at.entries()].map(([id, { x, y }]) => {
        const n = id === walk.centre ? centre : node(id);
        const isMember = members.includes(n);
        const warn = marks(n);
        return h("button", {
          type: "button", "data-id": id,
          className: ["node", n.kind, id === walk.centre && "centre", isMember && "member", walk.expanded.has(id) && "open", warn.length && "warned"].filter(Boolean).join(" "),
          style: `left: ${(x / W) * 100}%; top: ${(y / H) * 100}%`,
          "aria-label": `${n.display}${id === walk.centre ? ", the centre" : `, ${relation(n)}`}${warn.length ? `. ${warn.join(". ")}` : ""}`,
          title: warn.join(". "),
          onclick: () => {
            if (n.kind === "bag") { walk.expanded.has(id) ? walk.expanded.delete(id) : walk.expanded.add(id); draw(); return; }
            if (n.kind === "dynamic" || n.kind === "more" || id === walk.centre) return;
            walk.centre = id;
            walk.trail = Editor.mapTrail(walk.trail, id);
            draw();
            host.querySelector(".node.centre")?.focus();
          },
        }, `${icon[n.kind] ?? ""}${n.display}`, warn.length > 0 && h("small", {}, `⚠ ${warn.join(" · ")}`));
      });

      /* The same links in words, with their conditions */
      const rows = around.links.map((link) => {
        const out = link.from === walk.centre;
        const other = node(out ? link.to : link.from);
        const words = (WORDS[link.kind] ?? ["Linked with", "Linked with"])[out ? 0 : 1];
        return h("li", {},
          h("b", {}, words), " ", other.display,
          link.label && h("span", { className: "note" }, ` — ${link.label}`),
          link.dynamic && h("span", { className: "note" }, " (decided during play)"),
          (link.conditions ?? []).map((condition) => h("div", { className: "words" },
            `${CONDITION_WORDS[condition.kind]}: `, Editor.words.node(Editor.words.condition(condition.text)))));
      });

      const path = ctx.refs.pathOf?.(walk.centre);
      host.replaceChildren(...[
        h("div", { className: "bar crumbs", role: "navigation", "aria-label": "Places walked" },
          walk.trail.map((id, i) => h("button", { type: "button", className: `crumb${id === walk.centre ? " here" : ""}`, "aria-current": id === walk.centre ? "location" : "false",
            onclick: () => { walk.centre = id; walk.trail = walk.trail.slice(0, i + 1); draw(); } }, node(id).display)),
          h("span", { className: "grow" }),
          walk.centre !== home && path && button(`Open ${centre.display}`, () => ctx.open(path, "map"))),
        h("div", { className: "canvas" }, svg, nodes),
        around.more && h("p", { className: "note" }, `${around.more.display}: ${around.more.hidden.map((id) => node(id).display).join(", ")}`),
        h("h3", {}, "Links"),
        rows.length ? h("ul", { className: "links" }, rows) : h("p", { className: "note" }, "Nothing links here yet."),
      ].filter(Boolean));
    };
    draw();
    return host;
  };

  Editor.views.register({
    id: "map",
    label: "Map",
    order: 4,
    applies: (doc, ctx) => {
      if (doc.error || ctx.type === "list") return false;
      if (ctx.isGame || ["location", "scene"].includes(ctx.type) || pick(doc.meta, "entrance") !== undefined) return true;
      const key = keyOf(ctx.path);
      return ctx.refs.graph.links.some((link) => link.from === key || link.to === key);
    },
    render,
  });
})();
