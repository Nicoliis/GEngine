/* Constitution Principle VI: the editor's visual elements are written in .html files, never assembled in JavaScript
   (specs/005-editor-html-elements, FR-020, FR-022). Reads every editor script that editor/index.html loads and the
   <script> block of every editor element, and looks for markup built piece by piece.
   NOT_YET_MOVED lists the files still drawn the old way while the move is in progress: it may only shrink. */
(() => {
  group("Principle VI: editor markup lives in .html files");

  /* The renderer is the one place that turns markup into nodes. */
  const ALLOWED = new Set(["elements.js"]);

  const NOT_YET_MOVED = new Set([
    "app.js", "controls.js", "fields.js", "flow.js", "lines.js", "popups.js", "seekers.js", "words.js",
    "flows/list.js", "flows/scene.js", "flows/stat.js",
    "screens/calculation.js", "screens/condition.js", "screens/steps.js",
    "views/actions.js", "views/card.js", "views/header.js", "views/list.js", "views/map.js", "views/text.js",
    "workshop/board.js", "workshop/card.js", "workshop/celebrate.js", "workshop/picker.js", "workshop/workshop.js",
  ]);

  const PATTERNS = [
    [/\bEditor\.h\(/, "Editor.h("],
    [/\bControls\.h\(/, "Controls.h("],
    [/\bconst h = /, "a local h helper"],
    [/(^|[^\w.$])h\(/m, "h("],
    [/\bEditor\.fill\(/, "Editor.fill("],
    [/\bcreateElement(NS)?\(/, "createElement"],
    [/\.(inner|outer)HTML\s*=[^=]/, "innerHTML/outerHTML ="],
    [/\binsertAdjacentHTML\(/, "insertAdjacentHTML"],
    [/["'`]<\/?[a-zA-Z][a-zA-Z0-9-]*[\s>/]/, "markup in a string"],
  ];
  /* Comments may name what is forbidden; only code counts. */
  const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  const found = (text) => PATTERNS.filter(([pattern]) => pattern.test(code(text))).map(([, name]) => name);

  const read = async (path) => {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`${path} could not be read (${response.status})`);
    return response.text();
  };
  const editorScripts = async () => {
    const page = await read("../editor/index.html");
    return [...page.matchAll(/<script src="([^"]+)"/g)].map((match) => match[1]).filter((src) => !src.startsWith("../"));
  };

  test("no editor script builds markup piece by piece, except the files not moved yet", async () => {
    const wrong = [];
    for (const src of await editorScripts()) {
      if (ALLOWED.has(src) || NOT_YET_MOVED.has(src)) continue;
      const kinds = found(await read(`../editor/${src}`));
      if (kinds.length) wrong.push(`editor/${src}: ${kinds.join(", ")}`);
    }
    equal(wrong, []);
  });

  test("no editor element's script builds markup: it gives data and wires behaviour", async () => {
    const wrong = [];
    for (const name of Editor.ELEMENTS) {
      const file = `editor/elements/${name}.html`;
      const { script } = Engine.template.read(await read(`../${file}`), file);
      const kinds = script ? found(script.body) : [];
      if (kinds.length) wrong.push(`${file}: ${kinds.join(", ")}`);
    }
    equal(wrong, []);
  });

  test("the files not moved yet still build markup (a moved file leaves NOT_YET_MOVED, so the list only shrinks)", async () => {
    const scripts = new Set(await editorScripts());
    const moved = [];
    for (const src of NOT_YET_MOVED) {
      if (!scripts.has(src)) { moved.push(`${src} (no longer loaded)`); continue; }
      if (!found(await read(`../editor/${src}`)).length) moved.push(src);
    }
    equal(moved, [], "remove these from NOT_YET_MOVED in tests/rule.test.js");
  });
})();
