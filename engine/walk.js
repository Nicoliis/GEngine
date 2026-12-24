/* Visits everything written in one document and says what each piece is: a condition, an effect, the name
   of a document, a /command( ), code or a link in the prose. It only reads what is written: it never draws,
   never looks names up and never throws for an author's mistake (those arrive as visitor.error).
   Engine.check and the editor's index of references are both visitors of this walk.

     Engine.walk(doc, {
       condition({ text, tree, trail, action })       tree is Engine.parseExpression(text)
       effect({ verb, key, value, trail, action })     verb is normalised ("stats", "flag"); key is as written
       name({ text, link, trail, action })             link is the key's map link, or the effect's verb
       command({ text, name, args, trail, action })
       proseCode({ text, tree, trail })                {{ x }} and {{if x}}
       proseLink({ text, trail })                      [[x]] and [[x|label]]
       error({ message, trail, action })
     })

   trail is the path into doc.meta, such as ["actions", 0, "do", 1, "then", 0, "flag"], or ["body"]. */
(() => {
  const { AuthorError, norm, pick, toList, schema } = Engine;

  Engine.walk = (doc, visitor) => {
    const call = (name, event) => visitor[name]?.(event);
    const parse = (text, event, kind) => {
      try { call(kind, { ...event, text, tree: Engine.parseExpression(text) }); }
      catch (error) {
        if (!(error instanceof AuthorError)) throw error;
        call("error", { ...event, message: error.message });
      }
    };

    const condition = (text, trail, action) => {
      if (typeof text !== "string" || !text) return;
      parse(text, { trail, action }, "condition");
    };

    const command = (text, trail, action) => {
      const { name, args } = Engine.parseCommand(text);
      call("command", { text, name, args, trail, action });
      if (!Engine.commands[name]) return;
      if (name === "roll" || name === "calc") return condition(args.join(","), trail, action);
      const target = args[0] ?? "";
      if (Engine.isCommand(target)) return command(target, trail, action);
      if (target.includes("{{")) return;
      if (name === "doc") names([target], trail, action, "doc");
    };

    /* One or more document names: "a, b", [a, b], or the keys of { a: 1 } */
    const names = (value, trail, action, link) => {
      const isMap = value && typeof value === "object" && !Array.isArray(value);
      const list = isMap ? Object.keys(value) : toList(value);
      list.forEach((item, i) => {
        const at = [...trail, ...(isMap ? [item] : Array.isArray(value) ? [i] : [])];
        if (typeof item !== "string") call("error", { message: `"${item}" should be the name of a document.`, trail: at, action });
        else if (Engine.isCommand(item)) command(item, at, action);
        else call("name", { text: item, link, trail: at, action });
      });
    };

    const commandsIn = (value, trail, action) => {
      if (Engine.isCommand(value)) command(value, trail, action);
      else if (value && typeof value === "object")
        for (const [key, inside] of Object.entries(value)) commandsIn(inside, [...trail, Array.isArray(value) ? Number(key) : key], action);
    };

    const effects = (value, trail, action) => {
      const list = Array.isArray(value) ? value : [value];
      list.forEach((effect, i) => {
        if (!effect || typeof effect !== "object") return;
        const base = Array.isArray(value) ? [...trail, i] : trail;
        for (const [name, inside] of Object.entries(effect)) {
          const verb = norm(name);
          const at = [...base, name];
          if (verb === "if") condition(inside, at, action);
          else if (verb === "then" || verb === "else") effects(inside, at, action);
          else {
            call("effect", { verb, key: name, value: inside, trail: at, action });
            if (!Engine.effects[verb]) continue;
            if (schema.DOCUMENT_EFFECTS.includes(verb)) names(inside, at, action, verb);
            else commandsIn(inside, at, action);
          }
        }
      });
    };

    for (const [key, value] of Object.entries(doc.meta)) {
      const role = schema.role(doc.type, key);
      if (role === "condition") condition(value, [key], null);
      else if (role === "names") names(value, [key], null, Engine.schema.describe(doc.type, key).link);
      else if (role === "effects") effects(value, [key], null);
      else if (role === "actions") {
        if (!Array.isArray(value)) { call("error", { message: "actions must be a list: each one starts with \"- label:\".", trail: [key], action: null }); continue; }
        value.forEach((item, index) => {
          const label = pick(item, "label");
          const action = { index, label: label === undefined ? "" : String(label) };
          if (!label) call("error", { message: "There is an action without a label.", trail: [key, index], action });
          const keyOf = (name) => (item && typeof item === "object" && Object.keys(item).find((k) => norm(k) === name)) || name;
          condition(pick(item, "if"), [key, index, keyOf("if")], action);
          effects(pick(item, "do") ?? "", [key, index, keyOf("do")], action);
        });
      } else commandsIn(value, [key], null);
    }

    for (const [, code] of doc.body.matchAll(/\{\{(.*?)\}\}/gs)) {
      const text = code.trim();
      if (text && text !== "else" && text !== "end") parse(text.replace(/^if\s+/, ""), { trail: ["body"] }, "proseCode");
    }
    for (const [, link] of doc.body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) {
      const text = link.trim();
      if (text.includes("{{")) continue;
      if (Engine.isCommand(text)) command(text, ["body"], null);
      else call("proseLink", { text, trail: ["body"] });
    }
  };
})();
