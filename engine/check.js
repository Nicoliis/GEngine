/* Reads every document when the game loads and reports mistakes before anyone plays into them:
   conditions that cannot be read, unknown effects and commands, names of documents that do not exist. */
Engine.check = (library) => {
  const { pick, norm, toList, problems, AuthorError } = Engine;

  for (const doc of library.docs.values()) {
    const report = (message) => problems.add(message, doc.path);
    const condition = (text) => {
      if (typeof text !== "string" || !text) return;
      try { Engine.parseExpression(text); }
      catch (error) { if (error instanceof AuthorError) report(error.message); else throw error; }
    };
    const names = (value) => {
      const list = value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value) : toList(value);
      for (const name of list) {
        if (typeof name !== "string") report(`"${name}" should be the name of a document.`);
        else if (Engine.isCommand(name)) command(name);
        else if (!name.includes("{{") && !library.find(name, doc.key)) report(`There is no document called "${name}".`);
      }
    };
    const command = (text) => {
      const { name, args } = Engine.parseCommand(text);
      if (!Engine.commands[name]) return report(`Unknown command in "${text}". Commands: ${Object.keys(Engine.commands).join(", ")}.`);
      if (["roll", "calc"].includes(name)) return condition(args.join(","));
      const target = args[0] ?? "";
      if (Engine.isCommand(target)) return command(target);
      if (target.includes("{{")) return;
      if (name === "doc") names([target]);
      else if (!library.bag(target, doc.key)) report(`There is no folder or file called "${target}" to draw from.`);
    };
    const commandsIn = (value) => {
      if (Engine.isCommand(value)) command(value);
      else if (value && typeof value === "object") Object.values(value).forEach(commandsIn);
    };
    const effects = (value) => {
      for (const effect of Array.isArray(value) ? value : [value]) {
        if (!effect || typeof effect !== "object") continue;
        for (const [name, inside] of Object.entries(effect)) {
          const verb = norm(name);
          if (verb === "if") condition(inside);
          else if (verb === "then" || verb === "else") effects(inside);
          else if (!Engine.effects[verb]) report(`Unknown effect "${name}". Effects: ${Object.keys(Engine.effects).join(", ")}, if / then / else.`);
          else if (["go", "gain", "lose", "learn", "open", "close", "connect"].includes(verb)) names(inside);
          else commandsIn(inside);
        }
      }
    };

    for (const [name, value] of Object.entries(doc.meta)) {
      const key = norm(name);
      if (["available", "access", "hidden", "chooseif", "useif"].includes(key)) condition(value);
      else if (["adjacent", "exits", "entrance", "choices"].includes(key) || (key === "start" && doc.type !== "stat")) names(value);
      else if (/^on[-_ ]|^on[A-Z]/.test(name)) effects(value);
      else if (key === "actions") {
        if (!Array.isArray(value)) { report("actions must be a list: each one starts with \"- label:\"."); continue; }
        for (const action of value) {
          if (!pick(action, "label")) report("There is an action without a label.");
          condition(pick(action, "if"));
          effects(pick(action, "do") ?? "");
        }
      } else commandsIn(value);
    }
    for (const [, code] of doc.body.matchAll(/\{\{(.*?)\}\}/gs)) {
      const text = code.trim();
      if (text !== "else" && text !== "end") condition(text.replace(/^if\s+/, ""));
    }
    for (const [, link] of doc.body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g))
      if (!link.includes("{{")) names([link.trim()]);
  }
};
