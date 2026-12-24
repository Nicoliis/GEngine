/* Reads every document when the game loads and reports mistakes before anyone plays into them:
   conditions that cannot be read, unknown effects and commands, names of documents that do not exist.
   Engine.walk finds each piece; this file only decides what is a mistake. */
Engine.check = (library) => {
  const { problems } = Engine;
  const commandNames = () => Object.keys(Engine.commands).join(", ");
  const effectNames = () => Object.keys(Engine.effects).join(", ");

  for (const doc of library.docs.values()) {
    const report = (message, trail) => problems.add(message, doc.path, trail ? { trail } : null);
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
        if (!library.bag(target, doc.key)) report(`There is no folder or file called "${target}" to draw from.`, trail);
      },
    });
  }
};
