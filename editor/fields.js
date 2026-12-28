/* The one-line fields: a condition, a calculation or a list of steps shows as its sentence; a tap opens its
   construction screen in a pop-up (spec 003 FR-020, FR-024). Numbers are typed in place.
     Editor.fields.condition(value, set, ctx, { dice, title })
     Editor.fields.calculation(value, set, ctx, { dice, title })
     Editor.fields.steps(value, set, ctx, { title })
     Editor.fields.number(value, set, ctx, { dice, title })
   set(next) is called once, on the outermost Done, and only if the written value changed. */
(() => {
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

  const screen = (name) => Editor.screens[name];

  /* The shared button (editor/elements/fields/field.html): the sentence, and "Change it" for screen readers. */
  const field = ({ kind, title, sentence, open }) => Editor.ui.mount("fields/field", { kind, title, sentence, open });

  /* The openers: each opens its screen and resolves with { next } when the value changed, or null.
     The card uses them directly; the fields below wrap them in a one-line button. */
  const openCondition = async (current, ctx, { dice = false, title = "Only if" } = {}) => {
    const result = await Editor.popup.open({
      title, value: Editor.condition.read(current), describe: Editor.condition.sentence,
      render: (draft, api) => screen("condition")(draft, api, { ctx, dice }),
    });
    if (result === undefined) return null;
    const next = Editor.condition.write(result, current);
    return same(next, current) ? null : { next };
  };

  const openCalculation = async (current, ctx, { dice = false, title = "Amount" } = {}) => {
    const result = await Editor.popup.open({
      title, value: Editor.calculation.read(current), describe: Editor.calculation.sentence,
      render: (draft, api) => screen("calculation")(draft, api, { ctx, dice }),
    });
    if (result === undefined) return null;
    let next = Editor.calculation.write(result, current === undefined ? undefined : String(current));
    if (next !== undefined && Editor.calculation.plainNumber(result)) next = result.items[0].value;
    return same(next, current) || (next !== undefined && String(next) === String(current)) ? null : { next };
  };

  const stepsSentence = (value) => {
    const lines = Editor.lines.fromEffects(value);
    return lines.length ? lines.map(Editor.lines.short).join("; ") : "Nothing yet";
  };
  const openSteps = async (current, ctx, { title = "Steps" } = {}) => {
    const result = await Editor.popup.open({
      title, value: Editor.lines.fromEffects(current), describe: (lines) => (!Array.isArray(lines) ? "As written in the file" : lines.length ? lines.map(Editor.lines.short).join("; ") : "Nothing yet"),
      render: (draft, api) => Editor.screens.steps(draft, api, { ctx }),
      check: (draft) => (Array.isArray(draft) && !Editor.lines.complete(draft) ? "Fill in every part." : null),
    });
    if (result === undefined) return null;
    let lines;
    try { lines = Editor.screens.asLines(result); } catch { return null; } /* text that does not read: nothing is written */
    const next = Editor.lines.toEffects(lines, current);
    return next === current || same(next, current) ? null : { next };
  };

  /* A one-line field around an opener. */
  const wrapped = (kind, opener, sentenceOf) => (value, set, ctx, options = {}) => {
    let current = value;
    return field({
      kind, title: options.title ?? { condition: "Only if", calculation: "Amount", steps: "Steps" }[kind],
      sentence: () => sentenceOf(current),
      open: async () => {
        const changed = await opener(current, ctx, options);
        const extras = Editor.popup.takeExtras();
        if (!changed && !extras.length) return false;
        if (changed) current = changed.next;
        const write = () => { if (changed) set(changed.next); for (const extra of extras) extra.apply(Editor.app.documents().get(extra.path)); };
        /* A remembered value kept in another document is one undo entry with this field's change. */
        if (extras.length) Editor.app.together(extras.map((extra) => extra.path), write); else write();
        return true;
      },
    });
  };
  const condition = wrapped("condition", openCondition, (value) => Editor.words.condition(value ?? ""));
  const calculation = wrapped("calculation", openCalculation, (value) => Editor.words.calculationTree(Editor.calculation.read(value)));
  const steps = wrapped("steps", openSteps, stepsSentence);

  /* A number typed in place; anything else (a stat, dice, a sum) is a calculation field. */
  const number = (value, set, ctx, { dice = false, title = "Amount" } = {}) => {
    const plain = value === undefined || value === "" || typeof value === "number" || Editor.calculation.plainNumber(Editor.calculation.read(value));
    if (!plain) return calculation(value, set, ctx, { dice, title });
    /* 𝑥 opens the calculation screen; what it gives replaces this field (editor/elements/fields/number.html). */
    const variable = async (typed) => {
      const result = await Editor.popup.open({
        title, value: Editor.calculation.read(typed === "" ? undefined : typed), describe: Editor.calculation.sentence,
        render: (draft, api) => screen("calculation")(draft, api, { ctx, dice, variable: true }),
      });
      if (result === undefined) return undefined;
      const next = Editor.calculation.plainNumber(result) ? result.items[0].value : Editor.calculation.write(result);
      set(next);
      return next;
    };
    return Editor.ui.mount("fields/number", { value, set, ctx, title, variable, options: { dice, title } });
  };

  Editor.fields = { condition, calculation, steps, number, openCondition, openCalculation, openSteps };
})();
