/* The editor's visual elements (specs/005-editor-html-elements/contracts/editor-elements.md). Each one is a file,
   editor/elements/<name>.html, listed once in editor/index.html, with up to three blocks:

     <style>     CSS for this element only; "&" is its root. <style global> applies to the whole page.
     <template>  the HTML, with ${...} as in a JavaScript template string, and exactly one root element.
                 It sees what data() returns, plus props, state, html`...` (nested markup), part(name, props, key)
                 (another element included here), node(n) (a node made elsewhere, such as a part mounted by code
                 not moved yet, put here as it is) and attrs(object) (attributes given by a caller: className is
                 class, true is present, false and null are left out). Values are escaped; Engine.raw(text) is not.
                   ?disabled="${flag}"   a boolean attribute, there only when flag is true
                   .value="${text}"      a live property, set after drawing (never on the field being typed in)
                   data-key="${id}"      keeps a node the same node across redraws, even when the list is reordered
     <script>    calls element({ data(props, el), events, mounted(el), removed(el) }), all optional
                   events   { "click .button": (event, target, el) => ... }, delegated on the root
                   el       { props, state, root, redraw(), update(props), emit(type, detail), act(fn) }
                 data() may register a function with el.act(fn), which gives a number: put it in data-act="…" (called
                 on click), data-input="…" (on input) or data-change="…" (on change), with (event, target, el).
                 The numbers are given again at every redraw.

   The opening and closing tags of a block go at the start of a line.
   Editor.ui.mount(name, props) gives the element's root node, to put anywhere. A redraw patches the page in place:
   the field being typed in keeps its value, cursor and focus, and an open <details> stays open. A redraw only
   changes the attributes its template writes: one added by other code (a label, a flash) is left alone.
   This file is the only editor code that turns markup into nodes (tests/rule.test.js). */
(() => {
  const elements = new Map(); /* name -> definition */
  const instances = new WeakMap(); /* root node -> el */
  const watched = new Set(); /* instances with mounted() or removed() */

  /* ---------- loading ---------- */

  const register = (name, definition) => {
    elements.set(name, { name, ...definition });
    if (!definition.style) return;
    const style = document.createElement("style");
    style.dataset.styleOf = `editor:${name}`;
    style.textContent = definition.style.global ? definition.style.body : `[data-ed="${name}"] {${definition.style.body}}`;
    document.head.append(style);
  };

  const compile = (name, source) => {
    const file = `editor/elements/${name}.html`;
    const blocks = Engine.template.read(source, file);
    if (!blocks.template) throw new Error(`${file}: it needs a <template>`);
    const own = {};
    Engine.template.run(blocks.script, file, { element: (definition) => Object.assign(own, definition) });
    return { style: blocks.style, template: blocks.template, ...own };
  };

  /* Reads and registers the elements, in this order (their styles too). A file that cannot be read is drawn as a
     plain-words message wherever it is used; the others still load. base: where editor/elements/ is, seen from the
     page (the test page is in tests/). */
  const load = async (names, base = "elements/") => {
    const results = await Promise.allSettled(names.map((name) => Engine.template.fetch(`${base}${name}.html`)));
    results.forEach(({ value, reason }, i) => {
      const name = names[i];
      try {
        if (reason) throw reason;
        register(name, compile(name, value));
      } catch (error) {
        console.error(`editor/elements/${name}.html`, error);
        register(name, { broken: error.message });
      }
    });
  };

  /* ---------- drawing ---------- */

  const fail = (error) => { if (globalThis.reportError) reportError(error); else console.error(error); };
  const message = (name, text) => {
    const box = document.createElement("template");
    box.innerHTML = String(Engine.html`<p class="bad" data-ed="${name}">The editor part "${name}" could not be loaded: ${text}</p>`);
    return box.content.firstElementChild;
  };

  /* Markup -> one root node, with ?attr and .prop written out and the parts noted for later. */
  const parse = (markup) => {
    const box = document.createElement("template");
    box.innerHTML = markup.trim();
    const nodes = [...box.content.childNodes].filter((node) => node.nodeType === 1 || (node.nodeType === 3 && node.textContent.trim()));
    if (nodes.length !== 1 || nodes[0].nodeType !== 1) throw new Error("the template must have one root element");
    const root = nodes[0];
    for (const node of [root, ...root.querySelectorAll("*")]) {
      node.edOwned = new Set();
      for (const { name, value } of [...node.attributes]) {
        if (name[0] === "?") {
          node.removeAttribute(name);
          node.edOwned.add(name.slice(1));
          if (value !== "" && value !== "false") node.setAttribute(name.slice(1), "");
        } else if (name[0] === ".") {
          node.removeAttribute(name);
          (node.edProps ??= {})[name.slice(1)] = value;
        } else node.edOwned.add(name);
      }
    }
    return root;
  };

  const setProps = (node, props, live) => {
    if (!props || node === live) return;
    for (const [name, value] of Object.entries(props)) {
      const next = typeof node[name] === "boolean" ? value !== "" && value !== "false" : value;
      if (node[name] !== next) node[name] = next;
    }
  };

  /* Attributes a caller gave as an object, written out (escaped). */
  const attrs = (given = {}) => Engine.raw(Object.entries(given ?? {}).map(([name, value]) => {
    const attribute = name === "className" ? "class" : name === "tabIndex" ? "tabindex" : name === "inputMode" ? "inputmode" : name;
    if (value === false || value === null || value === undefined) return "";
    return value === true ? ` ${attribute}` : ` ${attribute}="${Engine.escape(value)}"`;
  }).join(""));

  /* Runs data() and the template: { root, parts }, or { hidden: true } when data() returns false. */
  const build = (el) => {
    const { def } = el;
    const parts = [];
    const part = (name, props = {}, key) => {
      parts.push({ name, props, key: key === undefined || key === null ? undefined : String(key) });
      return Engine.raw(`<ed-part data-part="${parts.length - 1}"></ed-part>`);
    };
    const node = (given) => {
      if (!given) return "";
      parts.push({ node: given });
      return Engine.raw(`<ed-part data-part="${parts.length - 1}"></ed-part>`);
    };
    el.acts = [];
    const data = def.data ? def.data(el.props, el) : {};
    if (data === false || data === null || data === undefined) return { hidden: true };
    const markup = Engine.print(def.template({ ...data, props: el.props, state: el.state, html: Engine.html, part, node, attrs, el }));
    return { root: parse(markup), parts };
  };

  const owner = (node) => {
    for (let at = node; at; at = at.parentElement) {
      const el = at.dataset?.ed && instances.get(at);
      if (el) return el;
    }
    return null;
  };

  /* A bubbling event is handled as it bubbles, so an inner element can stop it (Enter in a line of a list); one that
     does not bubble (focus, a script's own input or change) is caught on its way down. */
  const on = (root, type, handle) => {
    root.addEventListener(type, (event) => { if (!event.bubbles) handle(event); }, true);
    root.addEventListener(type, (event) => { if (event.bubbles) handle(event); });
  };

  /* Functions registered with el.act(fn), called through data-act, data-input and data-change. */
  const ACTS = { click: "act", input: "input", change: "change" };
  const listen = (el) => {
    for (const [type, attribute] of Object.entries(ACTS)) {
      on(el.root, type, (event) => {
        const target = event.target.closest?.(`[data-${attribute}]`);
        if (!target || !el.root.contains(target) || owner(target) !== el) return;
        el.acts[Number(target.dataset[attribute])]?.(event, target, el);
      });
    }
    for (const [when, handler] of Object.entries(el.def.events ?? {})) {
      const [type, ...selector] = when.split(" ");
      on(el.root, type, (event) => {
        const target = selector.length ? event.target.closest?.(selector.join(" ")) : el.root;
        if (!target || !el.root.contains(target) || owner(target) !== el) return;
        handler(event, target, el);
      });
    }
  };

  const adopt = (el, root) => {
    root.dataset.ed = el.name;
    if (el.key !== undefined) root.dataset.key = el.key;
    instances.set(root, el);
    el.root = root;
    listen(el);
  };

  /* Puts each part's element where its placeholder is. */
  const fill = (node, parts) => {
    const holders = node.localName === "ed-part" ? [node] : [...node.querySelectorAll("ed-part")];
    for (const holder of holders) {
      const given = parts[Number(holder.dataset.part)];
      holder.replaceWith(given.node ?? mount(given.name, given.props, { key: given.key }));
    }
  };

  const fresh = (el) => {
    let built;
    try { built = build(el); } catch (error) { fail(error); return message(el.name, error.message); }
    if (built.hidden) { const root = document.createElement("div"); root.hidden = true; el.hiddenByData = true; return root; }
    for (const node of [built.root, ...built.root.querySelectorAll("*")]) setProps(node, node.edProps, null);
    fill(built.root, built.parts);
    /* Built inside a <template>, the node belongs to its inert document until adopted: a link clicked there (the
       ZIP download) would do nothing. */
    return document.adoptNode(built.root);
  };

  const watch = (el) => {
    if (!el.def.mounted && !el.def.removed) return;
    el.pending = 0;
    watched.add(el);
    queueMicrotask(sweep);
  };

  const mount = (name, props = {}, { key } = {}) => {
    const def = elements.get(name) ?? { name, broken: `there is no "${name}" in the list of elements in editor/index.html` };
    const el = { name, def, props, state: {}, key: key === undefined || key === null ? undefined : String(key), root: null, acts: [] };
    el.act = (fn) => el.acts.push(fn) - 1;
    el.redraw = () => redraw(el);
    el.update = (next) => { el.props = next; redraw(el); };
    el.emit = (type, detail) => el.root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
    if (def.broken) {
      el.root = message(name, def.broken);
      instances.set(el.root, el);
      return el.root;
    }
    adopt(el, fresh(el));
    watch(el);
    return el.root;
  };

  /* ---------- patching in place ---------- */

  const keyOf = (node) => {
    if (node.nodeType !== 1) return `#${node.nodeType}`;
    if (node.localName === "ed-part") return null; /* paired by its part, below */
    const child = instances.get(node);
    if (child) return `part:${child.name}:${child.key ?? ""}`;
    if (node.dataset.key !== undefined) return `key:${node.localName}:${node.dataset.key}`;
    if (node.id) return `id:${node.localName}:${node.id}`;
    return `tag:${node.localName}`;
  };

  /* Only what the template wrote last time is taken away: attributes set by other code stay. */
  const patchAttributes = (old, next) => {
    for (const { name, value } of [...next.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    for (const name of old.edOwned ?? []) {
      if (next.hasAttribute(name)) continue;
      if (name === "open" && old.localName === "details") continue; /* the author opened it */
      old.removeAttribute(name);
    }
    old.edOwned = next.edOwned;
    if (old.localName === "details" && !old.hasAttribute("open") && next.hasAttribute("open")) old.open = true;
  };

  const patch = (old, next, parts, live) => {
    if (old.nodeType !== 1) { if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue; return; }
    const open = old.localName === "details" ? old.open : null;
    patchAttributes(old, next);
    if (open !== null) old.open = open || next.hasAttribute("open");
    setProps(old, next.edProps, live);
    patchChildren(old, next, parts, live);
  };

  const patchChildren = (old, next, parts, live) => {
    const queues = new Map();
    for (const node of old.childNodes) {
      const key = keyOf(node);
      if (key === null) continue;
      if (!queues.has(key)) queues.set(key, []);
      queues.get(key).push(node);
    }
    const take = (key) => queues.get(key)?.shift();
    let at = old.firstChild;
    for (const node of [...next.childNodes]) {
      let kept;
      if (node.localName === "ed-part" && parts[Number(node.dataset.part)].node) {
        kept = parts[Number(node.dataset.part)].node;
        const queue = kept.parentNode === old ? queues.get(keyOf(kept)) : null;
        if (queue?.includes(kept)) queue.splice(queue.indexOf(kept), 1);
      } else if (node.localName === "ed-part") {
        const { name, props, key } = parts[Number(node.dataset.part)];
        kept = take(`part:${name}:${key ?? ""}`);
        if (kept) instances.get(kept).update(props);
        else kept = mount(name, props, { key });
      } else {
        kept = take(keyOf(node));
        if (kept) patch(kept, node, parts, live);
        else { kept = node; if (node.nodeType === 1) { for (const inner of [node, ...node.querySelectorAll("*")]) setProps(inner, inner.edProps, null); fill(node, parts); } }
      }
      if (kept !== at) old.insertBefore(kept, at);
      else at = at.nextSibling;
    }
    for (const queue of queues.values()) for (const node of queue) node.remove();
  };

  const redraw = (el) => {
    if (el.def.broken || !el.root) return;
    const live = document.activeElement;
    const selection = live && "selectionStart" in live ? (() => { try { return [live.selectionStart, live.selectionEnd, live.scrollTop]; } catch { return null; } })() : null;
    let built;
    try { built = build(el); }
    catch (error) { fail(error); return; }
    if (built.hidden) { el.root.hidden = true; el.hiddenByData = true; return; }
    const next = built.root;
    next.dataset.ed = el.name;
    if (el.key !== undefined) next.dataset.key = el.key;
    if (next.localName !== el.root.localName) {
      /* A different root: drawn afresh in the same place. */
      for (const node of [next, ...next.querySelectorAll("*")]) setProps(node, node.edProps, null);
      fill(next, built.parts);
      const old = el.root;
      instances.delete(old);
      adopt(el, next);
      old.replaceWith(next);
      el.hiddenByData = false;
      return;
    }
    patch(el.root, next, built.parts, live);
    /* Shown again only when its own data() had hidden it: a root hidden by other code (a closed sheet) stays hidden. */
    if (el.hiddenByData && !next.hasAttribute("hidden")) el.root.hidden = false;
    el.hiddenByData = false;
    /* A node that had to move loses focus in some browsers: give it back, with its cursor. */
    if (live && live.isConnected && document.activeElement !== live) {
      live.focus({ preventScroll: true });
      if (selection) try { [live.selectionStart, live.selectionEnd, live.scrollTop] = selection; } catch { /* not a text field */ }
    }
  };

  /* ---------- mounted and removed ---------- */

  const sweep = () => {
    for (const el of watched) {
      if (!el.mountedAt && el.root.isConnected) {
        el.mountedAt = true;
        try { el.cleanup = el.def.mounted?.(el); } catch (error) { fail(error); }
      } else if (el.mountedAt && !el.root.isConnected) {
        watched.delete(el);
        try { if (typeof el.cleanup === "function") el.cleanup(); el.def.removed?.(el); } catch (error) { fail(error); }
      } else if (!el.mountedAt && ++el.pending > 3) watched.delete(el); /* drawn but never shown */
    }
  };
  new MutationObserver(() => { if (watched.size) sweep(); }).observe(document.documentElement, { childList: true, subtree: true });

  /* The instance whose root is node, or that holds it. */
  const instance = (node) => owner(node?.nodeType === 1 ? node : node?.parentElement ?? null);

  Editor.ui = { load, mount, instance, has: (name) => elements.has(name) };
})();
