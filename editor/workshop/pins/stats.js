/* Pins of a stat: where it starts and its limits (start, min, max), and how it is shown (display). A stat must join
   the run to count, so Workshop mode gives a new stat step: 1; this pin accounts for that plain number too. */
(() => {
  const { pick, norm } = Engine;
  const { register, helpers } = Editor.workshop.pins;
  const { write, put } = helpers;
  const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  const numberOr = (value, words) => value === undefined || isNumber(value) || (typeof value === "string" && words.includes(norm(value)));

  register({
    id: "stat-range", fits: ["stat"], tool: "card:stat", label: "Starts at, lowest, highest", explain: "Its first value, and the values it never goes past.", single: true,
    find: (doc, ctx) => {
      const [start, min, max, step] = ["start", "min", "max", "step"].map((key) => pick(doc.meta, key));
      if (!numberOr(start, []) || !numberOr(min, ["none"]) || !numberOr(max, ["none"])) return [];
      const claims = [{ key: "start" }, { key: "min" }, { key: "max" }];
      if (isNumber(step)) claims.push({ key: "step" });
      const number = (key, value, fallback, none) => ({ blank: "number", value: value ?? fallback, none, set: (n) => write(ctx, () => put(doc.meta, key, n === fallback && value === undefined ? undefined : n)) });
      return [{
        claims,
        parts: [
          { text: "Starts at" }, number("start", start, 0, false),
          { text: ", never below" }, number("min", min, 0, true),
          { text: ", never above" }, number("max", max, "none", true),
        ],
      }];
    },
  });

  register({
    id: "shown-as", fits: ["stat"], tool: "card:stat", label: "Shown as", explain: "A bar, a number, or not shown to the player.", single: true,
    find: (doc, ctx) => {
      const display = pick(doc.meta, "display");
      if (display !== undefined && !["bar", "number", "hidden"].includes(norm(String(display)))) return [];
      const max = pick(doc.meta, "max");
      const fallback = max === undefined || norm(String(max)) === "none" ? "number" : "bar";
      return [{
        claims: [{ key: "display" }],
        parts: [
          { text: "Shown as" },
          { blank: "choice", value: display === undefined ? fallback : norm(String(display)),
            options: [{ value: "bar", label: "a bar" }, { value: "number", label: "a number" }, { value: "hidden", label: "hidden" }],
            set: (value) => write(ctx, () => put(doc.meta, "display", value === fallback && display === undefined ? undefined : value)) },
        ],
      }];
    },
  });
})();
