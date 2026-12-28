/* The engine's reader and expressions: what every other part relies on. */
group("Engine: header reader");

const meta = (header) => Engine.parseDocument(`---\n${header}\n---\nbody`).meta;
const fails = (fn, pattern) => {
  try { fn(); } catch (error) { assert(pattern.test(error.message), `wrong message: ${error.message}`); return; }
  throw new Error("expected an error");
};

test("maps, lists, inline lists and maps", () => {
  equal(meta("a: 1\nb:\n  c: two\nd:\n  - x\n  - y: 3"), { a: 1, b: { c: "two" }, d: ["x", { y: 3 }] });
  equal(meta("a: [x, y, 2]\nb: { coin: -1, nerve: 2 }"), { a: ["x", "y", 2], b: { coin: -1, nerve: 2 } });
});

test("quoted text, true and false, long text", () => {
  equal(meta('a: "{{x}}"\nb: \'it\'\'s\'\nc: true\nd: false'), { a: "{{x}}", b: "it's", c: true, d: false });
  equal(meta("a: |\n  one\n\n  two\nb: >\n  joined\n  line"), { a: "one\n\ntwo", b: "joined line" });
});

test("comments are removed, colours are kept", () => {
  equal(meta("# a note\na: 1 # trailing\nb: #aabbcc"), { a: 1, b: "#aabbcc" });
});

test("tabs and repeated keys are refused with the line number", () => {
  fails(() => meta("a:\n\t- x"), /^Line 3: use spaces, not tabs/);
  fails(() => meta("a: 1\na: 2"), /^Line 3: "a" appears twice/);
});

test("a document without a header is all prose", () => {
  equal(Engine.parseDocument("just text"), { meta: {}, body: "just text" });
});

group("Engine: expressions");

const scope = (values = {}, pure = false) => ({
  lookup: ([name]) => { if (!(name in values)) throw new Engine.AuthorError(`Nothing is called "${name}"`); return values[name]; },
  call: (name, args) => `${name}(${args.join("|")})`,
  same: (a, b) => a === b,
  dice: () => { if (pure) throw new Engine.AuthorError("no dice here"); return 4; },
});
const value = (text, values, pure) => Engine.evaluate(text, scope(values, pure));

test("arithmetic precedence and comparison", () => {
  equal(value("1 + 2 * 3"), 7);
  equal(value("(1 + 2) * 3"), 9);
  equal(value("might - wits >= 1", { might: 3, wits: 1 }), true);
  equal(value("7 % 3"), 1);
});

test("dividing by zero gives 0", () => {
  equal(value("5 / 0"), 0);
  equal(value("5 % 0"), 0);
});

test("not, and, or", () => {
  equal(value("not a and b", { a: false, b: true }), true);
  equal(value("a or b", { a: false, b: 0 }), 0);
});

test("name functions keep their arguments as written", () => {
  equal(value("has(old-lantern, 2)"), "has(old-lantern|2)");
  equal(value("flag(leg-2a)"), "flag(leg-2a)");
});

test("dice roll in effects and are refused where the screen is redrawn", () => {
  equal(value("1d6 + 1"), 5);
  fails(() => value("1d6", {}, true), /no dice here/);
});

test("unreadable expressions are author mistakes", () => {
  fails(() => Engine.parseExpression("coin >="), /incomplete/);
  fails(() => Engine.parseExpression("(a"), /Missing "\)"/);
});

group("Engine: names");

test("names ignore case, spaces, dashes and underscores", () => {
  equal(Engine.norm("World Name"), Engine.norm("world-name"));
  equal(Engine.norm("Leg-2a"), Engine.norm("leg_2A"));
});

group("Engine: schema matches what a run does");

const runOf = (files) => {
  const run = Engine.Run.create(Fixtures.library(files), { runs: 0, unlocks: {} }, "schema");
  run.begin();
  return run;
};

test("game.md's on-start runs once, before the first place is entered", () => {
  const run = runOf([
    { path: "game.md", text: "---\nstart: here\non-start:\n  - set: { coin: 3 }\n  - gain: bread\n---\n" },
    { path: "here.md", text: "---\ntype: location\non-enter:\n  - if: has(bread)\n    then:\n      - stats: { coin: 1 }\n---\n" },
    { path: "coin.md", text: "---\ntype: stat\nstep: 1\n---\n" },
    { path: "bread.md", text: "---\ntype: item\n---\n" },
  ]);
  equal(run.state.items.bread, 1, "given at the start");
  equal(run.state.stats.coin, 4, `set to 3, then the first place saw the bread: ${JSON.stringify(run.state.stats)} ${JSON.stringify(Engine.problems.list)}`);
  equal(Engine.problems.list, [], "on-start is a key of game.md");
});

test("stat defaults: start 0, min 0, no max", async () => {
  equal(Engine.schema.describe("stat", "start").default, 0);
  equal(Engine.schema.describe("stat", "min").default, 0);
  equal(Engine.schema.describe("stat", "max").default, "none");
  const run = runOf([
    { path: "game.md", text: "---\nstart: here\n---\n" },
    { path: "here.md", text: "---\ntype: location\n---\n" },
    { path: "bare.md", text: "---\ntype: stat\nstep: 1\n---\n" },
  ]);
  equal(run.state.stats.bare, 0, "start");
  equal(run.limit("bare", "min"), 0, "min");
  equal(run.limit("bare", "max"), null, "max");
});

test("an item without a kind is a tool: using it does not spend it", async () => {
  equal(Engine.schema.describe("item", "kind").default, "tool");
  const run = runOf([
    { path: "game.md", text: "---\nstart: here\n---\n" },
    { path: "here.md", text: "---\ntype: location\non-enter:\n  - gain: stone\n---\n" },
    { path: "stone.md", text: "---\ntype: item\non-use:\n  - say: thud\n---\n" },
  ]);
  assert(run.use("stone"), "could not use it");
  equal(run.state.items.stone, 1);
});

test("game-example: coin has no max and shows as a number; food has a max and shows as a bar", async () => {
  const run = runOf(await Fixtures.game());
  equal(run.limit("stats/coin", "max"), null);
  equal(run.limit("stats/food", "max"), 10);
  equal(Engine.schema.describe("stat", "display").default, "bar if it has a max, else number");
});

test("start is the opening document in game.md and a number in a stat", () => {
  equal(Engine.schema.role("", "start"), "names");
  equal(Engine.schema.role("stat", "start"), "number");
  equal(Engine.schema.role("location", "on-first-enter"), "effects");
  equal(Engine.schema.role("item", "use_if"), "condition");
});

group("Engine: walker");

const walked = async (path, files) => {
  const library = Fixtures.library(files ?? await Fixtures.game());
  const doc = [...library.docs.values()].find((item) => item.path === path);
  const events = [];
  const record = (kind) => (event) => events.push({ kind, ...event });
  Engine.walk(doc, Object.fromEntries(["condition", "effect", "name", "command", "proseCode", "proseLink", "error"].map((kind) => [kind, record(kind)])));
  return events;
};

test("the inner step of a two-level branch knows its trail and its action", async () => {
  const events = await walked("woods/clearing.md");
  const learn = events.filter((e) => e.kind === "effect" && e.verb === "learn");
  equal(learn.map((e) => e.trail), [
    ["actions", 0, "do", 0, "then", 0, "then", 1, "learn"],
    ["actions", 0, "do", 0, "then", 0, "else", 1, "learn"],
  ]);
  equal(learn[0].action, { index: 0, label: "Read the old marker" });
  equal(events.filter((e) => e.kind === "condition").map((e) => e.text), ["flag(lamp-lit)", "nerve >= 2", "has(bread)", "knows(old-song)"]);
});

test("names, commands and prose", async () => {
  const village = await walked("places/village.md");
  equal(village.filter((e) => e.kind === "name").map((e) => [e.text, e.link]), [["places/market", "both"], ["places/road", "both"]]);
  equal(village.filter((e) => e.kind === "command").map((e) => e.text), ["/drawfrom(greetings)"]);
  equal(village.filter((e) => e.kind === "proseCode").map((e) => e.text), ["greeting"]);
  equal(village.filter((e) => e.kind === "proseLink").map((e) => e.text), ["the-gate"]);
  const hollow = await walked("woods/hollow.md");
  equal(hollow.filter((e) => e.kind === "proseCode").map((e) => e.text), ["flag(lamp-lit)"]);
});

test("a mistake arrives as an error and the walk goes on", async () => {
  const events = await walked("cases/bad-condition.md", await Fixtures.broken());
  equal(events.map((e) => [e.kind, e.message]), [["error", "\"coin >=\" is incomplete"]]);
});

group("Editor: schema");

test("every fixed key the editor shows is a key the engine understands for that type", () => {
  for (const type of Engine.schema.types()) {
    const known = Engine.schema.keys(type).map(({ key }) => Engine.norm(key));
    for (const key of Editor.schema.fixed(type)) assert(known.includes(Engine.norm(key)), `${type || "page"}: ${key}`);
  }
});

test("a stat's fixed fields come first and carry the engine's defaults", () => {
  const fields = Editor.schema.fields("stat");
  equal(fields.slice(0, 4).map((f) => [f.key, f.group]), [["start", "fixed"], ["min", "fixed"], ["max", "fixed"], ["display", "fixed"]]);
  equal(fields.find((f) => f.key === "max").default, "none");
  equal(Editor.schema.field("stat", "start").label, "Starts at");
});

group("Engine: xor, nand and nor (spec 003)");

test("truth tables", () => {
  const cases = [[false, false], [false, true], [true, false], [true, true]];
  for (const [a, b] of cases) {
    const values = { a, b };
    equal(value("a xor b", values), a !== b, `xor ${a} ${b}`);
    equal(value("a nand b", values), !(a && b), `nand ${a} ${b}`);
    equal(value("a nor b", values), !(a || b), `nor ${a} ${b}`);
  }
});

test("they bind like or: looser than and, left to right", () => {
  for (const [a, b, c] of [[true, true, true], [true, false, true], [false, false, true], [true, true, false]]) {
    const values = { a, b, c };
    equal(value("a and b xor c", values), (a && b) !== c, "a and b xor c");
    equal(value("a xor b or c", values), Boolean((a !== b) || c), "a xor b or c");
  }
});

test("their results are true or false", () => {
  equal(value("1 xor 0"), true);
  equal(value("2 nand 3"), false);
});

test("a document named nor is reported, because nor is now a word of conditions", async () => {
  Engine.check(Fixtures.library(await Fixtures.broken()));
  const notice = Engine.problems.list.find((p) => p.where === "cases/nor.md");
  equal(notice?.message, `"nor" is now a word of conditions (xor, nand, nor). Rename this document so conditions can name it.`);
});

group("Engine: pulling from tagged elements across the whole game (spec 006)");

const tagGame = (gameHeader = "") => [
  { path: "game.md", text: `---\nstart: camp\n${gameHeader}---\n` },
  { path: "camp.md", text: "---\ntype: location\n---\n" },
  { path: "foes/wolf.md", text: "---\ntags: foe, night\n---\n" },
  { path: "foes/bear.md", text: "---\ntags: Foe\n---\n" },
  { path: "elsewhere/bandit.md", text: "---\ntags: foe, night\n---\n" },
  { path: "elsewhere/ghost.md", text: "---\ntags: [foe, night]\n---\n" },
  { path: "rock.md", text: "---\ntags: stone\n---\n" },
];
const drawnKeys = (value) => [].concat(value).map((v) => String(v).replace(Engine.REF, ""));

test("a draw whose first argument is a tag takes only documents carrying every tag, from the whole game", () => {
  const run = runOf(tagGame());
  const ctx = { self: Engine.START_FILE };
  equal(drawnKeys(Engine.commands.all(run, ["tag=foe"], ctx)), ["elsewhere/bandit", "elsewhere/ghost", "foes/bear", "foes/wolf"], "every foe, in path order");
  equal(drawnKeys(Engine.commands.all(run, ["tag=foe", "tag=night"], ctx)), ["elsewhere/bandit", "elsewhere/ghost", "foes/wolf"], "foe and night");
  equal(drawnKeys(Engine.commands.all(run, ["foes", "tag=night"], ctx)), ["foes/wolf"], "narrowed to a folder, as before");
  equal(Engine.problems.list, []);
});

test("never twice: a unique draw by tag does not repeat in a run, and says when it runs out", () => {
  const run = runOf(tagGame());
  const ctx = { self: Engine.START_FILE };
  const got = drawnKeys(Engine.commands.drawuniquefrom(run, ["tag=foe", "4"], ctx));
  equal(new Set(got).size, 4, `four different: ${got}`);
  Engine.problems.clear();
  Engine.commands.drawuniquefrom(run, ["tag=foe"], ctx);
  assert(Engine.problems.list.some((p) => /ran out/.test(p.message)), "the fifth draw says it ran out");
});

test("SC-003: ten runs of a unique pull from four tagged documents meet at least three different ones", () => {
  const met = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    const run = Engine.Run.create(Fixtures.library(tagGame()), { runs: 0, unlocks: {} }, `seed-${seed}`);
    run.begin();
    met.add(drawnKeys(Engine.commands.drawuniquefrom(run, ["tag=foe"], { self: Engine.START_FILE }))[0]);
  }
  assert(met.size >= 3, `met only ${[...met]}`);
});

test("a pull stored on the game card is read by its name", () => {
  const run = runOf(tagGame("foe: /drawuniquefrom(tag=foe, tag=night)\n"));
  const name = run.render("{{foe.name}}", { self: "camp" });
  assert(["Bandit", "Ghost", "Wolf"].includes(name), `the foe's name: ${name}`);
  equal(Engine.problems.list, []);
});

group("Engine: weighted tables (spec 007)");

const tableGame = (rows, extra = []) => [
  { path: "game.md", text: "---\nstart: camp\n---\n" },
  { path: "camp.md", text: "---\ntype: location\n---\n" },
  { path: "loot/ring.md", text: "---\ntype: item\n---\n" },
  { path: "loot/coin.md", text: "---\ntype: item\ntags: common\n---\n" },
  { path: "loot/rag.md", text: "---\ntype: item\ntags: common\n---\n" },
  { path: "loot/locked.md", text: "---\ntype: item\ntags: common\navailable: unlocked(never)\n---\n" },
  { path: "tables/chest.md", text: `---\ntype: table\nentries:\n${rows}---\n` },
  ...extra,
];
const tableCounts = (files, args, n = 1000) => {
  const run = Engine.Run.create(Fixtures.library(files), { runs: 0, unlocks: {} }, "weights");
  run.begin();
  const seen = {};
  for (let i = 0; i < n; i++) {
    const got = String(Engine.commands.drawfrom(run, args, { self: Engine.START_FILE })).replace(Engine.REF, "") || "nothing";
    seen[got] = (seen[got] ?? 0) + 1;
  }
  return seen;
};
const nearShare = (seen, key, share, n = 1000) => assert(Math.abs((seen[key] ?? 0) / n - share) <= 0.03, `${key}: ${(seen[key] ?? 0) / n} vs ${share.toFixed(3)} ${JSON.stringify(seen)}`);

test("SC-002: draws from a table follow its weights within 3 points over 1000 draws", () => {
  const seen = tableCounts(tableGame("  - pick: ring\n    weight: 1\n  - tag: common\n    weight: 10\n  - nothing: true\n    weight: 5\n"), ["chest"]);
  nearShare(seen, "loot/ring", 1 / 16);
  nearShare(seen, "loot/coin", 5 / 16, 1000);
  nearShare(seen, "loot/rag", 5 / 16);
  nearShare(seen, "nothing", 5 / 16);
  equal(seen["loot/locked"], undefined, "an element not available yet never comes out; its share goes to the others");
});

test("a table inside a table splits its row by its own chances; one element reached twice adds up", () => {
  const files = tableGame("  - table: rare\n    weight: 4\n  - pick: ring\n    weight: 4\n",
    [{ path: "tables/rare.md", text: "---\ntype: table\nentries:\n  - pick: ring\n    weight: 1\n  - pick: coin\n    weight: 3\n---\n" }]);
  const seen = tableCounts(files, ["chest"]);
  nearShare(seen, "loot/ring", 0.5 * 0.25 + 0.5);
  nearShare(seen, "loot/coin", 0.5 * 0.75);
});

test("never twice from a table does not repeat and runs out; all gives every element once, in table order; nothing is never in all", () => {
  const files = tableGame("  - pick: rag\n    weight: 1\n  - pick: ring\n    weight: 9\n  - nothing: true\n    weight: 1\n");
  const run = runOf(files);
  const ctx = { self: Engine.START_FILE };
  equal(drawnKeys(Engine.commands.all(run, ["chest"], ctx)), ["loot/rag", "loot/ring"]);
  const got = drawnKeys(Engine.commands.drawuniquefrom(run, ["chest", "2"], ctx)).filter(Boolean);
  equal(new Set(got).size, got.length, `no repeat: ${got}`);
  Engine.problems.clear();
  for (let i = 0; i < 6; i++) Engine.commands.drawuniquefrom(run, ["chest"], ctx);
  assert(Engine.problems.list.some((p) => /ran out/.test(p.message)), "only nothing left: ran out");
});

test("a give of a draw from a table gives a new thing each time the step runs", () => {
  const files = tableGame("  - pick: ring\n    weight: 1\n  - pick: coin\n    weight: 1\n  - pick: rag\n    weight: 1\n");
  const run = runOf(files);
  for (let i = 0; i < 30; i++) run.perform([{ gain: "/drawfrom(chest)" }], { self: "camp" });
  const kinds = Object.keys(run.state.items).filter((key) => run.state.items[key] > 0);
  assert(kinds.length >= 2, `different items given: ${JSON.stringify(run.state.items)}`);
  equal(Engine.problems.list, []);
});
