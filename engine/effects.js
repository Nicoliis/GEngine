/* Effects: what happens inside "do:", "on-enter:", "on-use:" and the other "on-..." lists.
   Add an effect by adding a function here. It receives (run, value, ctx).
   Values that are /commands( ) are already solved when they get here. */
Engine.effects = {
  /* say: text */
  say: (run, value, ctx) => run.note({ kind: "say", text: run.render(run.toText(value), { ...ctx, pure: false }) }),
  /* stats: { hp: -2, might: +1 }      adds */
  stats: (run, value, ctx) => run.eachNumber(value, ctx, (name, n) => run.changeStat(name, n, ctx, false)),
  /* set: { hp: 10 }                   replaces */
  set: (run, value, ctx) => run.eachNumber(value, ctx, (name, n) => run.changeStat(name, n, ctx, true)),
  /* gain: lantern        gain: { coin: 3 }        lose works the same */
  gain: (run, value, ctx) => run.eachItem(value, ctx, (key, n) => run.changeItem(key, n)),
  lose: (run, value, ctx) => run.eachItem(value, ctx, (key, n) => run.changeItem(key, -n)),
  /* learn: lore-document              adds it to the journal */
  learn: (run, value, ctx) => run.eachDoc(value, ctx, (key) => run.learn(key)),
  /* flag: gate-open                   unflag removes it */
  flag: (run, value) => Engine.toList(value).forEach((name) => { run.state.flags[Engine.norm(name)] = true; }),
  unflag: (run, value) => Engine.toList(value).forEach((name) => { delete run.state.flags[Engine.norm(name)]; }),
  /* let: { rumour: /drawfrom(rumours) }   keeps a value to use later as {{rumour}} */
  let: (run, value) => {
    for (const [name, v] of Object.entries(value)) run.state.vars[Engine.norm(name)] = v;
  },
  /* unlock: ferryman                  permanent: survives the end of the run */
  unlock: (run, value) => Engine.toList(value).forEach((name) => run.unlock(name)),
  /* go: location-or-scene */
  go: (run, value, ctx) => run.eachDoc(value, ctx, (key) => run.go(key)),
  /* return: true                      leaves the scene, back to the location */
  return: (run) => { if (run.state.location) run.state.scene = null; },
  /* open / close: location            overrides its "access" condition */
  open: (run, value, ctx) => run.eachDoc(value, ctx, (key) => { run.state.access[key] = true; }),
  close: (run, value, ctx) => run.eachDoc(value, ctx, (key) => { run.state.access[key] = false; }),
  /* connect: [a, b]                   makes two locations adjacent */
  connect: (run, value, ctx) => {
    const [a, b] = Engine.toList(value).map((name) => run.place(run.find(name, ctx.self)));
    if (a && b) { run.addEdge(a, b); run.addEdge(b, a); }
    else Engine.problems.add("connect needs two locations: [a, b]", run.pathOf(ctx.self));
  },
  /* end: text      or      end: { title: ..., text: ... } */
  end: (run, value, ctx) => {
    const title = typeof value === "object" ? Engine.pick(value, "title") : null;
    const text = typeof value === "object" ? Engine.pick(value, "text") : value;
    const show = (v) => run.render(run.toText(v ?? ""), { ...ctx, pure: false });
    run.finish(title ? show(title) : Engine.label("the-end"), show(text));
  },
};
