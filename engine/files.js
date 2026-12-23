/* Gets the game's text files out of a ZIP, a chosen folder, or something dropped on the page.
   Every function returns [{ path, text }]. */
(() => {
  const { AuthorError } = Engine;
  const isDocument = (path) =>
    /\.(md|txt)$/i.test(path) && !path.split("/").some((part) => part.startsWith(".") || part === "__MACOSX");
  const clean = (path) => path.replace(/\\/g, "/").replace(/^\/+/, "").normalize("NFC");

  Engine.readZip = async (buffer) => {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const decode = new TextDecoder();
    let end = buffer.byteLength - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new AuthorError("This file is not a readable ZIP.");

    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count === 0xffff || at === 0xffffffff) throw new AuthorError("ZIP64 archives are not supported. Use a standard ZIP.");
    const files = [];
    for (let i = 0; i < count; i++) {
      if (view.getUint32(at, true) !== 0x02014b50) throw new AuthorError("The ZIP file list is damaged.");
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const size = view.getUint32(at + 20, true);
      const nameLength = view.getUint16(at + 28, true);
      const skip = view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      const local = view.getUint32(at + 42, true);
      const path = clean(decode.decode(bytes.subarray(at + 46, at + 46 + nameLength)));
      at += 46 + nameLength + skip;
      if (!isDocument(path)) continue;
      if (flags & 1) throw new AuthorError(`"${path}" is password protected.`);
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) files.push({ path, text: decode.decode(data) });
      else if (method === 8) {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        files.push({ path, text: await new Response(stream).text() });
      } else throw new AuthorError(`"${path}" uses a compression method browsers cannot read. Use a standard ZIP.`);
    }
    return files;
  };

  /* From <input type="file" webkitdirectory> */
  Engine.readFolder = (fileList) =>
    Promise.all([...fileList]
      .map((file) => ({ file, path: clean(file.webkitRelativePath || file.name) }))
      .filter(({ path }) => isDocument(path))
      .map(async ({ file, path }) => ({ path, text: await file.text() })));

  /* From a drop: one ZIP or one folder. */
  Engine.readDrop = async (dataTransfer) => {
    const entry = dataTransfer.items[0]?.webkitGetAsEntry?.();
    const file = dataTransfer.files[0];
    if (!entry?.isDirectory) {
      if (!file) throw new AuthorError("Drop a ZIP file or a folder.");
      return Engine.readZip(await file.arrayBuffer());
    }
    const files = [];
    const walk = async (folder) => {
      const reader = folder.createReader();
      for (;;) {
        const batch = await new Promise((ok, no) => reader.readEntries(ok, no));
        if (!batch.length) return;
        for (const item of batch) {
          if (item.isDirectory) await walk(item);
          else if (isDocument(item.fullPath)) {
            const found = await new Promise((ok, no) => item.file(ok, no));
            files.push({ path: clean(item.fullPath), text: await found.text() });
          }
        }
      }
    };
    await walk(entry);
    return files;
  };
})();
