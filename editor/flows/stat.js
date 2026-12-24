/* The quick flow for a stat: what it is called, what it means, where it starts and how high it goes,
   how it is shown, and (optional) what happens when it runs out. */
(() => {
  const { pick } = Engine;
  const { common, controls } = Editor.flows;
  const keyOf = (meta, name) => Editor.Controls.keyOf(meta, name);
  const put = (meta, name, value) => {
    const key = keyOf(meta, name);
    if (value === undefined || value === "") { if (key in meta) delete meta[key]; return; }
    if (meta[key] !== value) meta[key] = value;
  };
  const displayOf = (doc) => String(pick(doc.meta, "display") ?? (pick(doc.meta, "max") === undefined ? "number" : "bar")).toLowerCase();

  Editor.flows.register("stat", {
    title: () => "stat",
    /* A new stat joins the run, starts at 5 and goes up to 10, unless the author says otherwise. */
    defaults: (doc) => {
      doc.meta.step ??= 1;
      doc.meta.start ??= 5;
      doc.meta.max ??= 10;
    },
    steps: [
      common.type,
      common.name,
      common.prose("What does this number mean?", "How steady you are in the dark."),
      {
        id: "limits", ask: "Where does it start, and how high can it go?", owns: ["start", "max", "step"],
        read: (doc) => ({ start: pick(doc.meta, "start") ?? 0, max: pick(doc.meta, "max") ?? "" }),
        check: (answer) => (answer.max !== "" && Number.isFinite(Number(answer.max)) && Number(answer.max) < Number(answer.start) ? "The maximum is below the start." : null),
        write: (doc, answer) => {
          if (pick(doc.meta, "step") === undefined) doc.meta.step = 1;
          put(doc.meta, "start", answer.start === "" ? undefined : answer.start);
          put(doc.meta, "max", answer.max === "" ? undefined : answer.max);
        },
        part: (doc) => {
          const max = pick(doc.meta, "max");
          return { text: `starts at ${pick(doc.meta, "start") ?? 0}${max !== undefined ? `, up to ${max}` : ""}` };
        },
        control: (answer, set) => Editor.Controls.h("div", { className: "limits" },
          Editor.Controls.h("label", { className: "limit" }, "Starts at", controls.number(answer.start, (n) => { answer.start = n; set(answer); }, "Start")),
          Editor.Controls.h("label", { className: "limit" }, "Up to", controls.number(answer.max, (n) => { answer.max = n; set(answer); }, "Maximum"))),
      },
      {
        id: "display", ask: "How is it shown to the player?", owns: ["display"],
        read: displayOf,
        write: (doc, answer) => {
          if (displayOf(doc) === answer && pick(doc.meta, "display") === undefined) return;
          put(doc.meta, "display", answer);
        },
        part: (doc) => ({ text: `shown as ${displayOf(doc) === "hidden" ? "hidden" : `a ${displayOf(doc)}`}` }),
        control: (answer, set) => controls.choose([
          { value: "bar", label: "Bar", about: "Needs a maximum" }, { value: "number", label: "Number" }, { value: "hidden", label: "Hidden", about: "Only the game sees it" },
        ], answer, set),
      },
      common.lines("on-empty", "on-empty", "What happens when it runs out?", { optional: true, label: "When it runs out" }),
    ],
  });
})();
