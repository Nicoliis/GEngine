/* What an editor screen shows, as the author and assistive technology meet it
   (specs/005-editor-html-elements/contracts/screen-baseline.md):
     Screens.snapshot(doc) -> { text, controls, focusOrder }
   It records the visible text, and for each visible control its role, name, states and value, and the order Tab
   reaches them. It never records tags, classes, ids, wrappers or styles: those say how markup is built, which the
   move to editor/elements/ is free to change. */
(() => {
  const squash = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

  const visible = (node) => {
    if (!node.isConnected || node.closest("[hidden], [inert]")) return false;
    if (node.checkVisibility && !node.checkVisibility({ visibilityProperty: true })) return false;
    const closed = node.parentElement?.closest("details:not([open])");
    if (closed && !(node.closest("summary") && node.closest("summary").parentElement === closed)) return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 || box.height > 0;
  };

  const ROLE_OF_TAG = {
    button: "button", select: "combobox", textarea: "textbox", summary: "button", dialog: "dialog",
    ul: "list", ol: "list", li: "listitem", h1: "heading", h2: "heading", h3: "heading", h4: "heading",
  };
  const roleOf = (node) => {
    const own = node.getAttribute("role");
    if (own) return own;
    const tag = node.localName;
    if (tag === "a") return node.hasAttribute("href") ? "link" : null;
    if (tag === "img") return node.getAttribute("alt") ? "img" : null;
    if (tag === "input") {
      const type = (node.getAttribute("type") ?? "text").toLowerCase();
      if (type === "hidden" || type === "file") return null;
      return { checkbox: "checkbox", radio: "radio", button: "button", submit: "button", range: "slider", number: "spinbutton" }[type] ?? "textbox";
    }
    const role = ROLE_OF_TAG[tag];
    if (role === "heading") return `heading ${tag.slice(1)}`;
    return role ?? null;
  };

  const nameOf = (node) => {
    const doc = node.ownerDocument;
    const label = node.getAttribute("aria-label");
    if (label) return squash(label);
    const by = node.getAttribute("aria-labelledby");
    if (by) return squash(by.split(/\s+/).map((id) => doc.getElementById(id)?.textContent ?? "").join(" "));
    if (node.labels?.length) return squash([...node.labels].map((l) => l.textContent).join(" "));
    if (!["input", "textarea", "select", "ul", "ol", "dialog"].includes(node.localName)) {
      const text = squash(node.textContent);
      if (text) return text.slice(0, 120);
    }
    return squash(node.getAttribute("title") ?? node.getAttribute("placeholder") ?? "");
  };

  const STATES = ["aria-expanded", "aria-selected", "aria-pressed", "aria-checked", "aria-current", "aria-disabled", "aria-hidden"];
  const statesOf = (node) => {
    const out = [];
    if (node.disabled) out.push("disabled");
    if (node.checked) out.push("checked");
    if (node.required) out.push("required");
    if (node.readOnly) out.push("readonly");
    if (node.localName === "details" || node.localName === "dialog") { if (node.open) out.push("open"); }
    for (const name of STATES) if (node.hasAttribute(name)) out.push(`${name.slice(5)}=${node.getAttribute(name)}`);
    return out;
  };

  const CONTROLS = "button, a[href], input, textarea, select, summary, [role], h1, h2, h3, h4, img[alt], dialog[open], [tabindex]";

  const tabbable = (node) =>
    node.tabIndex >= 0 && !node.disabled && node.getAttribute("aria-hidden") !== "true"
    && (node.matches("button, a[href], input:not([type=hidden]), textarea, select, summary, [tabindex]"));

  const snapshot = (doc) => {
    const body = doc.body;
    const texts = [];
    const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = squash(node.nodeValue);
      if (!text || !node.parentElement || node.parentElement.closest("script, style, template")) continue;
      if (visible(node.parentElement)) texts.push(text);
    }
    const controls = [];
    const order = [];
    for (const node of body.querySelectorAll(CONTROLS)) {
      if (!visible(node)) continue;
      const role = roleOf(node);
      if (role) {
        const entry = { role, name: nameOf(node) };
        const states = statesOf(node);
        if (states.length) entry.states = states;
        if (["input", "textarea", "select"].includes(node.localName) && !["checkbox", "radio"].includes(node.type)) entry.value = node.value;
        controls.push(entry);
      }
      if (tabbable(node)) order.push([node.tabIndex, order.length, nameOf(node) || roleOf(node) || node.localName]);
    }
    const focusOrder = order.sort((a, b) => (a[0] > 0 || b[0] > 0) ? ((a[0] || Infinity) - (b[0] || Infinity)) || a[1] - b[1] : a[1] - b[1]).map((entry) => entry[2]);
    return { text: texts.join(" "), controls, focusOrder };
  };

  /* The first difference between two snapshots, in words, or null. */
  const differ = (expected, actual) => {
    if (expected.text !== actual.text) {
      const a = expected.text, b = actual.text;
      let at = 0;
      while (at < a.length && a[at] === b[at]) at++;
      return `text differs at "${a.slice(Math.max(0, at - 30), at + 50)}" → "${b.slice(Math.max(0, at - 30), at + 50)}"`;
    }
    const length = Math.max(expected.controls.length, actual.controls.length);
    for (let i = 0; i < length; i++) {
      const a = JSON.stringify(expected.controls[i]), b = JSON.stringify(actual.controls[i]);
      if (a !== b) return `control ${i + 1}: expected ${a} but got ${b}`;
    }
    const x = JSON.stringify(expected.focusOrder), y = JSON.stringify(actual.focusOrder);
    if (x !== y) {
      const i = expected.focusOrder.findIndex((name, at) => name !== actual.focusOrder[at]);
      return `focus order at ${i + 1}: expected "${expected.focusOrder[i]}" but got "${actual.focusOrder[i]}"`;
    }
    return null;
  };

  globalThis.Screens = { snapshot, differ };
})();
