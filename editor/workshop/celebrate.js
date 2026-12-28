/* Warm, quiet celebrations (spec FR-026, research R14): an ink stamp over the sticky note, a short line of praise
   read out to assistive technology, and the badge sliding towards the drawer. Nothing is modal, nothing makes a
   sound, everything goes away by itself or with a tap, and with reduced motion nothing moves. */
(() => {
  const queue = [];
  let busy = false;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const show = ({ stamp, praise, to }) => new Promise((done) => {
    const root = document.getElementById("workshop");
    const say = document.getElementById("ws-say");
    if (say) say.textContent = praise;
    if (!root || root.hidden) return done();
    let finish = () => {};
    /* The stamp is editor/elements/workshop/stamp.html; a tap on it finishes at once. */
    const mark = Editor.ui.mount("workshop/stamp", { text: stamp, still: still(), finish: () => finish() });
    const note = root.querySelector(".ws-note");
    (note ?? root).append(mark);
    finish = () => {
      if (!mark.isConnected) return done();
      const drawer = to && [...root.querySelectorAll(to)].find((node) => node.offsetParent !== null);
      if (drawer && !still()) {
        const from = mark.getBoundingClientRect(), there = drawer.getBoundingClientRect();
        mark.style.transform = `translate(${there.left - from.left}px, ${there.top - from.top}px) scale(.3)`;
        mark.classList.add("leaving");
        setTimeout(() => { mark.remove(); done(); }, 400);
      } else { mark.remove(); done(); }
    };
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
