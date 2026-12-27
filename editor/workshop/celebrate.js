/* Warm, quiet celebrations (spec FR-026, research R14): an ink stamp over the sticky note, a short line of praise
   read out to assistive technology, and the badge sliding towards the drawer. Nothing is modal, nothing makes a
   sound, everything goes away by itself or with a tap, and with reduced motion nothing moves. */
(() => {
  const h = (...args) => Editor.h(...args);
  const queue = [];
  let busy = false;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const show = ({ stamp, praise, to }) => new Promise((done) => {
    const root = document.getElementById("workshop");
    const say = document.getElementById("ws-say");
    if (say) say.textContent = praise;
    if (!root || root.hidden) return done();
    const mark = h("button", { type: "button", className: `ws-stamp${still() ? " still" : ""}`, "aria-hidden": "true", tabindex: -1 }, stamp);
    const note = root.querySelector(".ws-note");
    (note ?? root).append(mark);
    const finish = () => {
      if (!mark.isConnected) return done();
      const drawer = to && [...root.querySelectorAll(to)].find((node) => node.offsetParent !== null);
      if (drawer && !still()) {
        const from = mark.getBoundingClientRect(), there = drawer.getBoundingClientRect();
        mark.style.transform = `translate(${there.left - from.left}px, ${there.top - from.top}px) scale(.3)`;
        mark.classList.add("leaving");
        setTimeout(() => { mark.remove(); done(); }, 400);
      } else { mark.remove(); done(); }
    };
    mark.onclick = finish;
    setTimeout(finish, 4000);
  });

  const next = async () => {
    if (busy) return;
    busy = true;
    while (queue.length) await show(queue.shift());
    busy = false;
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.celebrate = {
    quest: (quest) => { queue.push({ stamp: "✔ Done", praise: `Quest done: ${quest.aim}` }); next(); },
    badge: (badge) => { queue.push({ stamp: `🏅 ${badge.name}`, praise: `New badge: ${badge.name}. ${badge.hint}`, to: "[data-drawer]" }); next(); },
  };
})();
