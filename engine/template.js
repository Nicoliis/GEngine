/* What the player (engine/ui.js) and the editor (editor/elements.js) both need to handle an element file.
   Nothing here draws or touches the page (specs/005-editor-html-elements/contracts/template.md).

     Engine.html`<p>${text}</p>`   escapes every value; Markup (and arrays of it) is inserted as it is
     Engine.raw(text)              trusted markup, not escaped (the output of Engine.markup)
     Engine.template.read(source, file)  cuts out <style>, <template> and <script>, as text
     Engine.template.fetch(path)   the text of a file, or an error that names it

   Needs Engine.escape (engine/markup.js). */
(() => {
  class Markup { constructor(text) { this.text = text; } toString() { return this.text; } }
  const print = (value) =>
    value instanceof Markup ? value.text
      : Array.isArray(value) ? value.map(print).join("")
        : value === null || value === undefined || value === false ? "" : Engine.escape(value);

  Engine.Markup = Markup;
  Engine.print = print;
  Engine.html = (strings, ...values) => new Markup(strings.reduce((out, part, i) => out + print(values[i - 1]) + part));
  Engine.raw = (text) => new Markup(text);

  /* Blocks are cut out as plain text: an HTML parser would break the ${...} inside them.
     The opening and closing tags of a block go at the start of a line. */
  const read = (source, file) => {
    const blocks = {};
    const rest = source.replace(/^<(style|template|script)\b([^>]*)>([\s\S]*?)^<\/\1>/gm, (whole, tag, attributes, body, at) => {
      blocks[tag] = { attributes, body, line: source.slice(0, at).split("\n").length };
      return "";
    });
    const open = rest.match(/^<(style|template|script)\b/m);
    if (open) throw new Error(`${file}: <${open[1]}> needs </${open[1]}> at the start of a line`);
    return {
      style: blocks.style && { body: blocks.style.body, global: /\bglobal\b/.test(blocks.style.attributes) },
      /* The template sees the names of its scope; html is the escaping tag. */
      template: blocks.template
        && new Function("scope", `with (scope) return html\`${blocks.template.body}\`;\n//# sourceURL=${file}.template`),
      script: blocks.script && { body: blocks.script.body, line: blocks.script.line },
    };
  };

  /* Runs a script block with the given names in scope. The blank lines and sourceURL make the browser's tools show
     the right file and line. */
  const run = (script, file, names) => {
    if (!script) return;
    const keys = Object.keys(names);
    new Function(...keys, `${"\n".repeat(Math.max(0, script.line - 3))}${script.body}\n//# sourceURL=${file}`)(...keys.map((key) => names[key]));
  };

  const fetchText = async (path) => {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`${path} could not be read (${response.status})`);
    return response.text();
  };

  Engine.template = { read, run, fetch: fetchText };
})();
