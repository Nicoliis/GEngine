/* A tiny test runner with no dependencies. Suites call group() and test(); index.html calls Tests.run().
   The result goes to #summary ("N passed, M failed") and window.TEST_RESULT, which headless.ps1 reads. */
(() => {
  const queue = [];
  let current = "";
  const fail = (message) => { throw new Error(message); };

  globalThis.group = (name) => { current = name; };
  globalThis.test = (name, fn) => queue.push({ group: current, name, fn });
  globalThis.assert = (value, message = "expected a true value") => { if (!value) fail(message); };
  globalThis.equal = (actual, expected, message = "") => {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) fail(`${message ? message + ": " : ""}expected ${b} but got ${a}`);
  };

  globalThis.Tests = {
    async run() {
      const results = document.getElementById("results");
      let passed = 0, failed = 0, shown = null;
      /* ONLY_GROUP (set by a suite in record mode) runs that group alone. */
      const chosen = globalThis.ONLY_GROUP ? queue.filter((item) => item.group === globalThis.ONLY_GROUP) : queue;
      for (const { group: name, name: title, fn } of chosen) {
        if (name !== shown) { results.append(Object.assign(document.createElement("h2"), { textContent: name })); shown = name; }
        const line = document.createElement("p");
        try { await fn(); passed++; line.className = "pass"; line.textContent = `✓ ${title}`; }
        catch (error) {
          failed++;
          line.className = "fail";
          /* where it broke, unless it is a failed assertion of the test itself */
          const at = /runner\.js/.test(String(error.stack).split("\n")[1] ?? "") ? "" : (String(error.stack).split("\n").find((l) => /\.js:\d+/.test(l)) ?? "").trim().replace(/^at\s+/, "");
          line.textContent = `✗ ${title}: ${error.message}${at ? ` (${at.replace(/^.*\/(?=[^/]+\.js)/, "")})` : ""}`;
          console.error(error);
        }
        results.append(line);
      }
      document.getElementById("summary").textContent = `${passed} passed, ${failed} failed`;
      document.body.classList.add(failed ? "failed" : "passed");
      globalThis.TEST_RESULT = { passed, failed, done: true };
    },
  };
})();
