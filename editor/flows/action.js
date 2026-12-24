/* The quick flow for an action, built inside a place or a scene: the button text, when it is offered,
   and what it does. Its "document" is the action itself ({ label, if, do }), which the parent flow keeps. */
(() => {
  const { pick } = Engine;
  const { common, controls } = Editor.flows;

  Editor.flows.register("action", {
    title: () => "action",
    steps: [
      {
        id: "label", ask: "What does the button say?", owns: ["label"],
        read: (doc) => String(pick(doc.meta, "label") ?? ""),
        check: (answer) => (String(answer).trim() ? null : "Give the button some words."),
        write: (doc, answer) => { const key = Editor.Controls.keyOf(doc.meta, "label"); if (doc.meta[key] !== answer.trim()) doc.meta[key] = answer.trim(); },
        part: (doc) => ({ text: String(pick(doc.meta, "label") ?? ""), sentence: false }),
        control: (answer, set) => controls.text(answer, set, { "aria-label": "Button text", placeholder: "Grind flour", className: "big" }),
      },
      common.lines("if", "if", "When is it offered?", { optional: true, condition: true, label: "Only if", quick: ["flag"] }),
      common.lines("do", "do", "What does it do?", { label: "Does", quick: ["stat", "item"] }),
    ],
  });
})();
