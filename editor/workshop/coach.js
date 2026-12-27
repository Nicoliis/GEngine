/* Guidance for the quest in progress: the step's words on the sticky note, an outline around the control it is
   about (any element with a matching data-coach attribute), and sample text to keep or replace (spec FR-014).
   It never moves focus by itself and never stops a tap from reaching anything else. */
(() => {
  let target = null;

  /* Outline the controls named by a step's target: "new-card", "add-pin", "pin:leads-to", "card:place"... */
  const outline = (name) => {
    for (const node of document.querySelectorAll(".ws-coached")) node.classList.remove("ws-coached");
    target = name;
    if (!name) return;
    for (const node of document.querySelectorAll(`#workshop [data-coach="${CSS.escape(name)}"], .ws-picker [data-coach="${CSS.escape(name)}"]`)) node.classList.add("ws-coached");
  };
  /* Called after every redraw, so a control drawn later is outlined too. */
  const again = () => outline(target);

  /* Put a sample into the text box the author was last in, or the first empty one on the open card. */
  let lastBox = null;
  document.addEventListener("focusin", (event) => {
    if (event.target.matches?.("#workshop input[type=text], #workshop textarea")) lastBox = event.target;
  });
  const useSample = (text) => {
    const open = document.querySelector("#workshop .ws-sheet:not([hidden])");
    const box = (lastBox && document.contains(lastBox) && lastBox) || open?.querySelector("textarea:placeholder-shown, input[type=text]:placeholder-shown");
    if (!box) return false;
    box.value = text;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  };

  Editor.workshop = Editor.workshop ?? {};
  Editor.workshop.coach = { outline, again, useSample };
})();
