/* The quick flow for a page (text, a choice offered by a scene...): what it is called, what it says, and
   (optional) what happens when it is chosen. */
(() => {
  const { common } = Editor.flows;
  Editor.flows.register("page", {
    title: () => "page",
    steps: [
      common.type,
      common.name,
      common.prose("What does it say?", "You grew up beside the forge."),
      common.lines("on-choose", "on-choose", "What happens when it is chosen?", { optional: true, label: "When chosen", quick: ["stat", "item"] }),
    ],
  });
})();
