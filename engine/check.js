/* Reads every document when the game loads and reports mistakes before anyone plays into them:
   conditions that cannot be read, unknown effects and commands, names of documents that do not exist.
   Engine.walk finds each piece; this file only decides what is a mistake. */
Engine.check = (library) => {
  const { problems } = Engine;
  const commandNames = () => Object.keys(Engine.commands).join(", ");
  const effectNames = () => Object.keys(Engine.effects).join(", ");

  for (const doc of library.docs.values()) {
    const report = (message, trail) => problems.add(message, doc.path, trail ? { trail } : null);
    /* xor, nand and nor became words of conditions: a document with one of those names can no longer be named bare. */
    if (["xor", "nand", "nor"].includes(doc.id)) report(`"${doc.id}" is now a word of conditions (xor, nand, nor). Rename this document so conditions can name it.`);
    const name = ({ text, trail }) => {
      if (!text.includes("{{") && !library.find(text, doc.key)) report(`There is no document called "${text}".`, trail);
    };

    Engine.walk(doc, {
      error: ({ message, trail }) => report(message, trail),
      name,
      proseLink: name,
      effect: ({ verb, key, trail }) => {
        if (!Engine.effects[verb]) report(`Unknown effect "${key}". Effects: ${effectNames()}, if / then / else.`, trail);
      },
      command: ({ text, name: command, args, trail }) => {
        if (!Engine.commands[command]) return report(`Unknown command in "${text}". Commands: ${commandNames()}.`, trail);
        const target = args[0] ?? "";
        if (["roll", "calc", "doc"].includes(command) || Engine.isCommand(target) || target.includes("{{")) return;
        /* A draw by tag from the whole game: something must carry every tag. */
        if (/^tag\s*=/i.test(target)) {
          const tags = args.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => Engine.norm(arg.split("=")[1]));
          const found = library.everything(tags).entries.some(({ doc }) => tags.every((tag) => doc.tags.includes(tag)));
          if (!found) report(`Nothing in the game is tagged "${args.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => arg.split("=")[1].trim()).join(", ")}" to draw from.`, trail);
          return;
        }
        if (!library.bag(target, doc.key)) report(`There is no folder or file called "${target}" to draw from.`, trail);
      },
    });
  }
};
