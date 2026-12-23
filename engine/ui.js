/* Puts the visual elements on the page. Each one is a file, elements/<name>.html, with up to three blocks:

     <style>     CSS that only affects this element (write "&" for the element itself).
                 <style global> applies to the whole page.
     <template>  the HTML, with ${...} as in a JavaScript template string. It sees what data() returns,
                 plus session, label and problems. Nest more HTML with html`...`.
     <script>    calls element({ data(Engine), events, update(Engine) }), all optional
                 data     what the template uses; returning false hides the element
                 events   { "click .button": (event, target, Engine) => ... }

   The opening and closing tags of a block go at the start of a line.
   Place an element anywhere with <div data-element="name"></div>, also inside another element. */
globalThis.UI = {};

(() => {
  class Markup { constructor(text) { this.text = text; } toString() { return this.text; } }
  const print = (value) =>
    value instanceof Markup ? value.text
      : Array.isArray(value) ? value.map(print).join("")
        : value === null || value === undefined || value === false ? "" : Engine.escape(value);

  /* html`<p>${text}</p>` escapes what you put in it. UI.raw(text) does not. */
  globalThis.html = (strings, ...values) => new Markup(strings.reduce((out, part, i) => out + print(values[i - 1]) + part));
  UI.raw = (text) => new Markup(text);

  /* Game prose (Markdown) -> HTML */
  UI.prose = (text) => UI.raw(Engine.markup(text, (name) => {
    const { library, run } = Engine.session;
    const doc = library.find(name, null);
    return doc ? run.nameOf(doc.key) : null;
  }));

  const elements = {};
  UI.element = (name, definition) => {
    elements[name] = definition;
    const style = document.createElement("style");
    style.dataset.styleOf = name;
    style.textContent = definition.global ? definition.style : `[data-element="${name}"] {${definition.style ?? ""}}`;
    document.head.append(style);
  };

  /* The text of elements/<name>.html -> what UI.element takes. Blocks are cut out as plain text:
     an HTML parser would break the ${...} inside them. */
  const compile = (name, source) => {
    const file = `elements/${name}.html`;
    const blocks = {};
    const rest = source.replace(/^<(style|template|script)\b([^>]*)>([\s\S]*?)^<\/\1>/gm, (whole, tag, attributes, body, at) => {
      blocks[tag] = { attributes, body, line: source.slice(0, at).split("\n").length };
      return "";
    });
    const open = rest.match(/^<(style|template|script)\b/m);
    if (open) throw new Error(`${file}: <${open[1]}> needs </${open[1]}> at the start of a line`);

    const own = {};
    if (blocks.script) {
      const { body, line } = blocks.script;
      /* The blank lines and sourceURL make the browser's tools show the right file and line. */
      new Function("element", `${"\n".repeat(Math.max(0, line - 3))}${body}\n//# sourceURL=${file}`)((definition) => Object.assign(own, definition));
    }
    const template = blocks.template
      && new Function("scope", `with (scope) return html\`${blocks.template.body}\`;\n//# sourceURL=${file}.template`);

    return {
      style: blocks.style?.body,
      global: /\bglobal\b/.test(blocks.style?.attributes ?? ""),
      events: own.events,
      update: own.update,
      view(Engine) {
        const data = own.data ? own.data(Engine) : {};
        if (!data || !template) return "";
        return template({ session: Engine.session, label: Engine.label, problems: Engine.problems, ...data });
      },
    };
  };

  /* Reads and registers the elements. Their styles apply in the order given. */
  UI.load = async (names) => {
    const sources = names.map(async (name) => {
      const response = await fetch(`elements/${name}.html`, { cache: "no-cache" });
      if (!response.ok) throw new Error(`elements/${name}.html could not be read (${response.status})`);
      return response.text();
    });
    const results = await Promise.allSettled(sources);
    results.forEach(({ value, reason }, i) => {
      try {
        if (reason) throw reason;
        UI.element(names[i], compile(names[i], value));
      } catch (error) {
        console.error(`elements/${names[i]}.html`, error);
        UI.element(names[i], { view() { throw error; } });
      }
    });
  };

  function refresh(host) {
    const name = host.dataset.element;
    const definition = elements[name];
    if (!host.ready) {
      host.ready = true;
      for (const [when, handler] of Object.entries(definition?.events ?? {})) {
        const [type, ...selector] = when.split(" ");
        host.addEventListener(type, (event) => {
          const target = selector.length ? event.target.closest?.(selector.join(" ")) : host;
          if (target && host.contains(target)) handler(event, target, Engine);
        });
      }
    }
    let markup;
    try {
      if (!definition) throw new Error(`there is no "${name}" in the list of elements in index.html`);
      markup = print(definition.view(Engine)).trim();
    } catch (error) {
      console.error(error);
      markup = String(html`<p>The element "${name}" failed: ${error.message}</p>`);
    }
    if (host.markup !== markup) { host.innerHTML = markup; host.markup = markup; }
    host.hidden = !markup;
    for (const child of host.querySelectorAll("[data-element]"))
      if (child.parentElement.closest("[data-element]") === host) refresh(child);
  }

  UI.render = () => {
    const root = document.querySelector('[data-element="app"]');
    const before = Engine.problems.list.length;
    const hadFocus = document.activeElement !== document.body;
    for (const definition of Object.values(elements)) definition.update?.(Engine);
    refresh(root);
    if (Engine.problems.list.length !== before) refresh(root); /* found while drawing */
    if (hadFocus && document.activeElement === document.body)
      root.querySelector("[data-focus]")?.focus({ preventScroll: true });
  };
})();
