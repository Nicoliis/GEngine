/* Keeps games, runs and permanent unlocks in this browser (IndexedDB).
   If the browser refuses, everything still works but only until the page is closed. */
(() => {
  const memory = new Map();
  let opening;
  const open = () => (opening ??= new Promise((ok, no) => {
    const request = indexedDB.open("engine-html", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("data");
    request.onsuccess = () => ok(request.result);
    request.onerror = () => no(request.error);
  }));
  const ask = async (mode, action) => {
    const db = await open();
    return new Promise((ok, no) => {
      const transaction = db.transaction("data", mode);
      const request = action(transaction.objectStore("data"));
      transaction.oncomplete = () => ok(request.result);
      transaction.onerror = transaction.onabort = () => no(transaction.error);
    });
  };
  const safely = async (action, fallback) => {
    try { return await action(); }
    catch { Engine.store.works = false; return fallback(); }
  };

  Engine.store = {
    works: true,
    get: (key) => safely(() => ask("readonly", (data) => data.get(key)), () => memory.get(key)),
    set: (key, value) => {
      const copy = JSON.parse(JSON.stringify(value));
      return safely(() => ask("readwrite", (data) => data.put(copy, key)), () => void memory.set(key, copy));
    },
    remove: (key) => safely(() => ask("readwrite", (data) => data.delete(key)), () => void memory.delete(key)),
    keys: () => safely(() => ask("readonly", (data) => data.getAllKeys()), () => [...memory.keys()]),
  };
})();
