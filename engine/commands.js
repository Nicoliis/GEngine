/* Commands: what a value like  WorldName: /drawuniquefrom(world-names)  does.
   Add a command by adding a function here. It receives (run, args, ctx) and returns the value.
   ctx.self is the key of the document the command is written in. */
Engine.commands = {
  /* Take from a bag without putting back: nothing comes out twice in the same run. */
  drawuniquefrom: (run, args, ctx) => run.draw(args, ctx, true),
  /* Take from a bag and put back. */
  drawfrom: (run, args, ctx) => run.draw(args, ctx, false),
  /* Everything in the bag, as a list. */
  all: (run, args, ctx) => {
    const { name, tags } = run.bagRequest(args, ctx);
    const bag = run.bag(name, ctx, tags);
    /* From a table, every element it can give (nothing is left out). */
    return bag ? run.candidates(bag, tags).filter((entry) => !entry.nothing).map((entry) => run.takeOut(entry, ctx)) : [];
  },
  /* One specific document. */
  doc: (run, args, ctx) => {
    const key = run.find(args[0], ctx.self);
    if (!key) return "";
    run.pull(key, ctx.self);
    return Engine.REF + key;
  },
  /* A calculation or dice: /roll(2d6 + 1). Both names do the same. */
  roll: (run, args, ctx) => run.evaluate(args.join(","), ctx),
  calc: (run, args, ctx) => run.evaluate(args.join(","), ctx),
};
