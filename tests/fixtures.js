/* Loads the test fixtures through the local server's folder listing: game-example/files/ and tests/broken/.
   The author's own games in Games/ are private and never read, so any URL that goes there is refused. */
(() => {
  const isDocument = (name) => /\.(md|txt)$/i.test(name);
  const guard = (url) => { if (/(^|\/)Games\//i.test(new URL(url, location.href).pathname)) throw new Error(`Fixtures never read ${url}`); };

  /* Every document below url, as [{ path, text }] with the bytes decoded exactly (CRLF and BOM kept). */
  const folder = async (url, prefix = "") => {
    guard(url);
    const listing = await (await fetch(url)).text();
    const names = [...listing.matchAll(/<a href="([^"?#]+)"/g)].map(([, href]) => decodeURIComponent(href))
      .filter((href) => !href.startsWith(".") && !href.startsWith("/") && !href.includes("://"));
    const files = [];
    for (const name of names) {
      if (name.endsWith("/")) files.push(...(await folder(url + encodeURI(name), prefix + name)));
      else if (isDocument(name)) {
        guard(url + name);
        const bytes = await (await fetch(url + encodeURI(name))).arrayBuffer();
        files.push({ path: prefix + name, text: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes) });
      }
    }
    return files.sort((a, b) => (a.path < b.path ? -1 : 1));
  };

  const cache = {};
  globalThis.Fixtures = {
    folder,
    game: () => (cache.game ??= folder("/game-example/files/")),
    /* The same game as a ZIP, ready to open in the player or the editor. */
    gameZip: async () => Engine.readZip(await (await fetch("/game-example/compress.zip")).arrayBuffer()),
    broken: () => (cache.broken ??= folder("/tests/broken/")),
    /* A library built the way the editor and the player build one. */
    library: (files) => { Engine.problems.clear(); return new Engine.Library(files); },
  };
})();
