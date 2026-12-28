# Contract: Shared template pieces

`engine/template.js` holds what the player (`engine/ui.js`) and the editor (`editor/elements.js`) both need to
handle an element file (FR-008, R1). It does not draw anything and does not touch the page.

```
Engine.html`…${value}…` → Markup     // escapes every value; Markup and arrays of Markup are inserted as is
Engine.raw(text) → Markup             // trusted markup, not escaped
Engine.template.read(source, file) → { style: { body, global }, template: fn(scope) → Markup, script: { body, line } }
Engine.template.fetch(path) → Promise<string>   // rejects with "<path> could not be read (<status>)"
```

- `read` cuts out `<style>`, `<template>` and `<script>` as text, with tags at the start of a line, exactly as
  `engine/ui.js` does today. An unclosed block throws `"<file>: <tag> needs </tag> at the start of a line"`.
- `template` runs the template body as a tagged template over `scope`, with `//# sourceURL=<file>.template`.
  The script's source line is kept, so browser tools point at the right line of the .html file.
- Values that are `null`, `undefined` or `false` print as nothing. Numbers and strings are escaped with
  `Engine.escape`.

## Compatibility

- `globalThis.html` and `UI.raw` remain aliases of `Engine.html` and `Engine.raw`. No file in `elements/` changes.
- `engine/ui.js` keeps `UI.element`, `UI.load`, `UI.render` and its whole-host redraw. Every existing player test
  and the sample games pass unchanged.
- `engine/template.js` needs `Engine.escape` (`engine/markup.js`). The editor's `index.html` therefore loads
  `engine/markup.js` and `engine/template.js` before its own scripts.
