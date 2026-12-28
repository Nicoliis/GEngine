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
  /* The escaping template and the reading of element files are shared with the editor (engine/template.js). */
  const print = Engine.print;

  /* html`<p>${text}</p>` escapes what you put in it. UI.raw(text) does not. */
  globalThis.html = Engine.html;
  UI.raw = Engine.raw;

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

  /* The text of elements/<name>.html -> what UI.element takes. */
  const compile = (name, source) => {
    const file = `elements/${name}.html`;
    const blocks = Engine.template.read(source, file);
    const own = {};
    Engine.template.run(blocks.script, file, { element: (definition) => Object.assign(own, definition) });
    const template = blocks.template;

    return {
      style: blocks.style?.body,
      global: blocks.style?.global ?? false,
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
    const sources = names.map((name) => Engine.template.fetch(`elements/${name}.html`));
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
