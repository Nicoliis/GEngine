/* One playthrough. Everything that changes lives in run.state, which is plain data and can be saved.
   Part 1 builds the run by steps. Part 2 reads values. Part 3 plays. */
(() => {
  const { AuthorError, problems, norm, pick, toList, REF, isRef, isCommand } = Engine;
  const IDENTITY = new Set(["id", "type", "step", "tags", "available"]);
  const isLater = (name) => norm(name) === "actions" || /^on[-_ ]|^on[A-Z]/.test(name); /* solved when it happens */
  const MAX_DEPTH = 30;

  Engine.Run = class {
    constructor(library, profile, state) {
      Object.assign(this, { library, profile, state, current: Infinity, queue: [], draining: false, depth: 0 });
    }

    static create(library, profile, seed) {
      const run = new Engine.Run(library, profile, {
        seed, rng: Engine.hash(String(seed)), hash: library.hash, begun: false,
        built: {}, trace: [], bags: {}, edges: {}, access: {},
        stats: {}, empty: {}, items: {}, flags: {}, vars: {}, visited: {}, known: [], done: {},
        location: null, scene: null, turn: 0, log: [], ended: null,
      });
      run.construct();
      return run;
    }

    /* ---------- 1. Construction ---------- */

    /* game.md goes first and pulls what it names. Then every document with a "step", in order.
       Documents without a step only join when something pulls them. */
    construct() {
      const staged = [...this.library.docs.values()].filter((doc) => doc.step !== null && doc.key !== Engine.START_FILE);
      this.current = 0;
      this.pull(Engine.START_FILE, null);
      this.drain();
      for (const step of [...new Set(staged.map((doc) => doc.step))].sort((a, b) => a - b)) {
        this.current = step;
        for (const doc of staged) if (doc.step === step && this.isAvailable(doc)) this.pull(doc.key, null);
        this.drain();
      }
      this.current = Infinity;
    }

    pull(key, by) {
      const doc = this.library.docs.get(key);
      if (!doc || this.state.built[key] || (doc.step ?? 0) > this.current) return;
      if (!this.queue.some((item) => item.key === key)) this.queue.push({ key, by });
    }

    drain() {
      if (this.draining) return;
      this.draining = true;
      try { while (this.queue.length) { const { key, by } = this.queue.shift(); this.build(key, by); } }
      finally { this.draining = false; }
    }

    /* Used when something needs a document right now. */
    touch(key, by) {
      if (this.state.built[key]) return;
      const doc = this.library.docs.get(key);
      if ((doc.step ?? 0) > this.current) {
        problems.add(`This is needed at step ${this.current} but it belongs to step ${doc.step}.`, doc.path);
        return;
      }
      this.build(key, by);
      this.drain();
    }

    build(key, by) {
      if (this.state.built[key]) return;
      const doc = this.library.docs.get(key);
      const fields = (this.state.built[key] = {});
      this.state.trace.push({ key, by, step: Number.isFinite(this.current) ? this.current : null });
      /* Only drawn values are kept; plain ones are always read from the document. */
      for (const [name, value] of Object.entries(doc.meta))
        if (!IDENTITY.has(norm(name)) && !isLater(name) && Engine.hasCommand(value)) fields[name] = this.resolve(value, { self: key });

      for (const name of ["start", "choices", "entrance"]) {
        if (name === "start" && doc.type === "stat") continue;
        for (const other of this.refs(key, name)) this.pull(other, key);
      }
      for (const [name, twoWay] of [["adjacent", true], ["exits", false]])
        for (const other of this.refs(key, name)) {
          const place = this.place(other, key);
          if (!place || place === key) continue;
          this.addEdge(key, place);
          if (twoWay) this.addEdge(place, key);
          this.pull(place, key);
        }
      if (doc.type === "stat") {
        this.state.stats[key] = this.number(this.field(key, "start") ?? 0, { self: key });
        this.state.empty[key] = this.isEmpty(key);
      }
    }

    addEdge(from, to) {
      const list = (this.state.edges[from] ??= []);
      if (!list.includes(to)) list.push(to);
    }

    /* A document with an "entrance" (a section) stands for the location it opens into. */
    place(key, by = null, seen = []) {
      if (!key || seen.includes(key)) return key;
      if (this.rawField(key, "entrance") === undefined) return key;
      this.touch(key, by);
      const [entrance] = this.refs(key, "entrance");
      return entrance ? this.place(entrance, key, [...seen, key]) : null;
    }

    isAvailable(doc) {
      return this.test(pick(doc.meta, "available"), { self: null, pure: true, where: doc.key });
    }

    /* -- bags -- */

    /* A first argument that is a tag (/drawfrom(tag=foe)) draws from the whole game: the name is then empty. */
    bagRequest(args, ctx) {
      const all = args.map((arg) => (isCommand(arg) ? this.resolve(arg, ctx) : this.render(arg, ctx)));
      const [name, ...rest] = /^tag\s*=/i.test(String(all[0] ?? "")) ? ["", ...all] : all;
      const tags = rest.filter((arg) => /^tag\s*=/i.test(arg)).map((arg) => norm(arg.split("=")[1]));
      const count = rest.find((arg) => !/^tag\s*=/i.test(arg));
      return { name: name ?? "", tags, count: count === undefined ? null : this.number(count, ctx) };
    }

    bag(name, ctx, tags = []) {
      if (!name && tags.length) return this.library.everything(tags);
      const bag = this.library.bag(name, ctx.self);
      if (!bag) problems.add(`There is no folder or file called "${this.plain(name)}" to draw from.`, this.pathOf(ctx.self));
      return bag;
    }

    candidates(bag, tags) {
      if (bag.table) return this.tableEntries(bag).filter(({ doc }) => !tags.length || (doc && tags.every((tag) => doc.tags.includes(tag))));
      return bag.entries.filter(({ doc }) =>
        doc ? this.isAvailable(doc) && tags.every((tag) => doc.tags.includes(tag)) : !tags.length);
    }

    /* A weighted table as leaves { value, doc, weight } (spec 007): an element row gives its weight; a tag row shares
       it equally among the available elements carrying the tag; a table row spreads it over that table's own leaves,
       by their chances; a nothing row is a leaf with no document. Leaves of one element add up. A table reaching
       itself counts for nothing there (the checker names it). */
    tableEntries(bag) {
      return Engine.tableLeaves(this.library, bag, (doc) => this.isAvailable(doc));
    }

    draw(args, ctx, unique) {
      const { name, tags, count } = this.bagRequest(args, ctx);
      const bag = this.bag(name, ctx, tags);
      if (!bag) return count === null ? "" : [];
      const taken = unique ? (this.state.bags[bag.key] ??= []) : [];
      const left = this.candidates(bag, tags);
      for (const value of taken) {
        const at = left.findIndex((entry) => entry.value === value);
        if (at >= 0) left.splice(at, 1);
      }
      const drawn = [];
      for (let i = 0; i < (count ?? 1); i++) {
        if (!left.length) {
          problems.add(`"${bag.key}" ran out: there was nothing left to draw.`, this.pathOf(ctx.self));
          break;
        }
        /* Weighted leaves (a table) by their weights; anything else uniformly, as before. */
        if (unique && left.every((entry) => entry.nothing)) {
          problems.add(`"${bag.key}" ran out: there was nothing left to draw.`, this.pathOf(ctx.self));
          break;
        }
        let at;
        if (bag.table) {
          const total = left.reduce((sum, entry) => sum + entry.weight, 0);
          let point = this.random() * total;
          at = left.findIndex((entry) => (point -= entry.weight) < 0);
          if (at < 0) at = left.length - 1;
        } else at = Math.floor(this.random() * left.length);
        const entry = left[at];
        if (unique && !entry.nothing) { taken.push(entry.value); left.splice(at, 1); }
        drawn.push(this.takeOut(entry, ctx));
      }
      return count === null ? drawn[0] ?? "" : drawn;
    }

    takeOut(entry, ctx) {
      if (!entry.doc) return this.resolve(entry.value, ctx);
      this.pull(entry.doc.key, ctx.self);
      return entry.value;
    }

    random() {
      this.state.rng = (this.state.rng + 0x6d2b79f5) >>> 0;
      let t = this.state.rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    /* ---------- 2. Reading values ---------- */

    pathOf(key) { return this.library.docs.get(key)?.path ?? ""; }
    plain(value) { return isRef(value) ? value.slice(1) : String(value); }

    find(name, from) {
      const text = isRef(name) ? name : this.render(String(name), { self: from });
      const doc = this.library.find(text, from);
      if (!doc) problems.add(`There is no document called "${this.plain(text)}".`, this.pathOf(from));
      return doc?.key ?? null;
    }

    /* Solve /commands( ) wherever they are inside a value. */
    resolve(value, ctx) {
      if (isCommand(value)) {
        const { name, args } = Engine.parseCommand(value);
        const command = Engine.commands[name];
        if (!command) {
          problems.add(`Unknown command in "${value}". Commands: ${Object.keys(Engine.commands).join(", ")}.`, this.pathOf(ctx.self));
          return value;
        }
        try { return command(this, args, ctx); }
        catch (error) { return this.report(error, ctx, ""); }
      }
      if (Array.isArray(value)) return value.flatMap((item) => this.resolve(item, ctx));
      if (value && typeof value === "object")
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, this.resolve(item, ctx)]));
      return value;
    }

    report(error, ctx, fallback) {
      if (!(error instanceof AuthorError)) throw error;
      problems.add(error.message, this.pathOf(ctx.where ?? ctx.self));
      return fallback;
    }

    rawField(key, name) {
      return pick(this.state.built[key], name) ?? pick(this.library.docs.get(key)?.meta, name);
    }

    field(key, name) {
      if (!this.library.docs.has(key)) return undefined;
      this.touch(key, null);
      return this.rawField(key, name);
    }

    /* A field as something readable: its own {{ }} are filled in from its document. */
    fieldValue(key, name) {
      const part = norm(name);
      if (part === "name") return this.nameOf(key);
      if (key in this.state.stats && (part === "max" || part === "min")) return this.limit(key, part) ?? "";
      const value = this.field(key, name);
      return typeof value === "string" && value.includes("{{") ? this.render(value, { self: key, pure: true }) : value;
    }

    refs(key, name) {
      return toList(this.field(key, name)).map((item) => this.find(item, key)).filter(Boolean);
    }

    nameOf(key) {
      const doc = this.library.docs.get(key);
      if (!doc) return "";
      const name = this.field(key, "name") ?? this.field(key, "title");
      if (name !== undefined) return this.render(this.toText(name), { self: key, pure: true });
      const words = doc.id.replace(/[-_]+/g, " ");
      return words[0].toUpperCase() + words.slice(1);
    }

    bodyOf(key) {
      this.touch(key, null);
      return this.render(this.library.docs.get(key)?.body ?? "", { self: key, pure: true });
    }

    toText(value) {
      if (value === undefined || value === null) return "";
      if (isRef(value)) return this.nameOf(value.slice(1));
      if (Array.isArray(value)) return value.map((item) => this.toText(item)).join(", ");
      if (typeof value === "number") return String(Math.round(value * 100) / 100);
      if (typeof value === "object") return Object.entries(value).map(([key, item]) => `${key}: ${this.toText(item)}`).join(", ");
      return String(value);
    }

    /* Fill in {{ value }} and {{if condition}} ... {{else}} ... {{end}} */
    render(text, ctx) {
      if (!text.includes("{{")) return text;
      if (this.depth > MAX_DEPTH) {
        problems.add("A {{ }} ends up needing itself.", this.pathOf(ctx.self));
        return "";
      }
      this.depth++;
      try {
        const parts = text.split(/\{\{(.*?)\}\}/s); /* even: text, odd: code */
        let at = 0;
        const run = (show, inside) => {
          let out = "";
          while (at < parts.length) {
            if (at % 2 === 0) { if (show) out += parts[at]; at++; continue; }
            const code = parts[at].trim();
            if (inside && (code === "else" || code === "end")) return out;
            at++;
            const condition = code.match(/^if\s+(.*)$/s);
            if (condition) {
              const yes = show && this.test(condition[1], ctx);
              out += run(yes, true);
              if (parts[at]?.trim() === "else" && at % 2 === 1) { at++; out += run(show && !yes, true); }
              if (at >= parts.length) problems.add("An {{if}} is missing its {{end}}.", this.pathOf(ctx.self));
              else at++;
            } else if (show) {
              try { out += this.toText(this.evaluate(code, ctx)); }
              catch (error) { out += this.report(error, ctx, `⟨${code}⟩`); }
            }
          }
          return out;
        };
        return run(true, false);
      } finally { this.depth--; }
    }

    evaluate(text, ctx) {
      return Engine.evaluate(String(text), {
        lookup: (parts) => this.lookup(parts, ctx),
        call: (name, args) => this.ask(name, args, ctx),
        same: (a, b) => (isRef(a) && isRef(b) ? a === b : norm(this.toText(a)) === norm(this.toText(b))),
        dice: (count, sides) => {
          if (ctx.pure) throw new AuthorError(`Dice cannot be used in "${text}": it is read every time the screen is drawn. Roll in an effect instead.`);
          let total = 0;
          for (let i = 0; i < Math.min(count, 1000); i++) total += 1 + Math.floor(this.random() * sides);
          return total;
        },
      });
    }

    test(condition, ctx) {
      if (condition === undefined || condition === "") return true;
      if (typeof condition !== "string") return Boolean(condition);
      try { return Boolean(this.evaluate(condition, ctx)); }
      catch (error) { return this.report(error, ctx, false); }
    }

    number(value, ctx) {
      if (typeof value === "number") return value;
      try {
        const result = this.evaluate(this.render(String(value), ctx), ctx);
        const n = Number(result);
        if (Number.isNaN(n)) throw new AuthorError(`"${value}" is not a number`);
        return Math.round(n);
      } catch (error) { return this.report(error, ctx, 0); }
    }

    /* What a word means, nearest first: this document, kept values, stats, game.md, any document. */
    lookup(parts, ctx) {
      const [head, ...rest] = parts;
      const word = norm(head);
      const statKey = this.statKey(head);
      let value;
      if (word === "this" && ctx.self) value = REF + ctx.self;
      else if (ctx.self && this.rawField(ctx.self, head) !== undefined) value = this.fieldValue(ctx.self, head);
      else if (ctx.self && word === "name") value = this.nameOf(ctx.self);
      else if (Object.hasOwn(this.state.vars, word)) value = this.state.vars[word];
      else if (statKey) value = rest.length ? REF + statKey : this.stat(statKey);
      else if (this.rawField(Engine.START_FILE, head) !== undefined) value = this.fieldValue(Engine.START_FILE, head);
      else {
        const doc = this.library.find(head, ctx.self);
        if (!doc) throw new AuthorError(`Nothing is called "${head}"`);
        value = REF + doc.key;
      }
      for (const part of rest) {
        const inside = isRef(value) ? this.fieldValue(value.slice(1), part) : pick(value, part);
        if (inside === undefined) throw new AuthorError(`"${parts.join(".")}" has no "${part}"`);
        value = inside;
      }
      return value;
    }

    /* has(x), visited(x)... */
    ask(name, args, ctx) {
      const key = () => this.library.find(args[0] ?? "", ctx.self)?.key
        ?? (() => { throw new AuthorError(`There is no document called "${args[0] ?? ""}"`); })();
      const s = this.state;
      /* Asking about a document must not bring it into the run. */
      const builtPlace = () => { const found = key(); return s.built[found] ? this.place(found) : null; };
      switch (name) {
        case "has": return (s.items[key()] ?? 0) >= (args[1] === undefined ? 1 : this.number(args[1], ctx));
        case "count": return s.items[key()] ?? 0;
        case "flag": return Boolean(s.flags[norm(args[0] ?? "")]);
        case "visited": return Boolean(s.visited[builtPlace()]);
        case "at": return s.location !== null && s.location === builtPlace();
        case "knows": return s.known.includes(key());
        case "drawn": return Boolean(s.built[key()]);
        case "unlocked": return Boolean(this.profile.unlocks[norm(args[0] ?? "")]);
        case "turn": return s.turn;
        case "runs": return this.profile.runs;
      }
    }

    /* ---------- 3. Play ---------- */

    /* -- stats -- */

    statKey(name) {
      const wanted = norm(name);
      return Object.keys(this.state.stats).find((key) => norm(this.library.docs.get(key)?.id ?? "") === wanted) ?? null;
    }

    limit(key, side) {
      const value = this.rawField(key, side);
      if (value === undefined || value === "") return side === "min" ? 0 : null;
      return norm(value) === "none" ? null : this.number(value, { self: key, pure: true });
    }

    clamp(key, value) {
      const min = this.limit(key, "min"), max = this.limit(key, "max");
      if (max !== null) value = Math.min(value, max);
      if (min !== null) value = Math.max(value, min);
      return value;
    }

    /* What carried items add: passive: { might: 1 } */
    bonus(key) {
      let total = 0;
      for (const item of Object.keys(this.state.items))
        for (const [name, amount] of Object.entries(this.rawField(item, "passive") || {}))
          if (this.statKey(name) === key) total += this.number(amount, { self: item, pure: true });
      return total;
    }

    stat(key) {
      if (this.depth > MAX_DEPTH) throw new AuthorError(`The limits of "${key}" end up needing themselves.`);
      this.depth++;
      try { return this.clamp(key, this.state.stats[key] + this.bonus(key)); }
      finally { this.depth--; }
    }

    isEmpty(key) {
      const min = this.limit(key, "min");
      return min !== null && this.stat(key) <= min;
    }

    changeStat(name, amount, ctx, replace) {
      const key = this.statKey(name);
      if (!key) { problems.add(`There is no stat called "${name}" in this run.`, this.pathOf(ctx.self)); return; }
      const before = this.stat(key);
      this.state.stats[key] = this.clamp(key, replace ? amount : before + amount) - this.bonus(key);
      const change = this.stat(key) - before;
      if (change && norm(this.field(key, "display") ?? "") !== "hidden")
        this.note({ kind: "stat", name: this.nameOf(key), change });
    }

    checkEmptyStats() {
      for (const key of Object.keys(this.state.stats)) {
        const empty = this.isEmpty(key), was = this.state.empty[key];
        this.state.empty[key] = empty;
        if (empty && !was) this.trigger(key, "on-empty");
      }
    }

    eachNumber(map, ctx, fn) {
      if (!map || typeof map !== "object" || Array.isArray(map)) {
        problems.add("stats and set need { name: number }.", this.pathOf(ctx.self));
        return;
      }
      for (const [name, value] of Object.entries(map)) fn(name, this.number(value, ctx));
    }

    /* -- items and lore -- */

    eachDoc(value, ctx, fn) {
      for (const name of toList(value)) {
        const key = this.find(name, ctx.self);
        if (key) { this.touch(key, ctx.self); fn(key); }
      }
    }

    eachItem(value, ctx, fn) {
      if (value && typeof value === "object" && !Array.isArray(value))
        for (const [name, amount] of Object.entries(value)) this.eachDoc([name], ctx, (key) => fn(key, this.number(amount, ctx)));
      else this.eachDoc(value, ctx, (key) => fn(key, 1));
    }

    changeItem(key, amount) {
      const before = this.state.items[key] ?? 0;
      const after = Math.max(0, before + amount);
      if (after) this.state.items[key] = after; else delete this.state.items[key];
      if (after === before) return;
      this.note({ kind: "item", name: this.nameOf(key), change: after - before });
      if (after > before) this.trigger(key, "on-gain");
    }

    learn(key) {
      if (this.state.known.includes(key)) return;
      this.state.known.push(key);
      this.note({ kind: "learn", name: this.nameOf(key) });
    }

    unlock(name) {
      const key = norm(name);
      if (this.profile.unlocks[key]) return;
      this.profile.unlocks[key] = true;
      /* Announced only if it is a document; other unlocks are private marks of the game. */
      const doc = this.library.find(String(name), null);
      if (doc) this.note({ kind: "unlock", name: String(pick(doc.meta, "name") ?? doc.id) });
    }

    /* -- effects -- */

    trigger(key, name) {
      const effects = this.field(key, name);
      if (effects !== undefined) this.perform(effects, { self: key });
    }

    perform(effects, ctx) {
      if (this.effectDepth > MAX_DEPTH) {
        problems.add("These effects keep causing each other without end.", this.pathOf(ctx.self));
        return;
      }
      this.effectDepth = (this.effectDepth ?? 0) + 1;
      try {
        for (const effect of Array.isArray(effects) ? effects : [effects]) {
          if (this.state.ended) return;
          if (typeof effect !== "object") { if (effect !== "") this.effect("say", effect, ctx); continue; }
          const condition = pick(effect, "if");
          if (condition !== undefined && !this.test(condition, ctx)) {
            const otherwise = pick(effect, "else");
            if (otherwise !== undefined) this.perform(otherwise, ctx);
            continue;
          }
          for (const [name, value] of Object.entries(effect)) {
            const verb = norm(name);
            if (verb === "then") this.perform(value, ctx);
            else if (verb !== "if" && verb !== "else") this.effect(verb, value, ctx);
            if (this.state.ended) return;
          }
        }
      } finally { this.effectDepth--; }
    }

    effect(verb, value, ctx) {
      const effect = Engine.effects[verb];
      if (!effect) {
        problems.add(`Unknown effect "${verb}". Effects: ${Object.keys(Engine.effects).join(", ")}, if / then / else.`, this.pathOf(ctx.self));
        return;
      }
      effect(this, this.resolve(value, ctx), ctx);
      this.drain();
      if (["stats", "set", "gain", "lose"].includes(verb)) this.checkEmptyStats();
    }

    note(line) { this.state.log.at(-1)?.lines.push(line); }

    finish(title, text) {
      this.state.ended = { title, text };
      this.profile.runs++;
    }

    /* -- places -- */

    isScene(key) { return this.library.docs.get(key).type === "scene" || this.rawField(key, "choices") !== undefined; }

    go(target) {
      const key = this.place(target);
      if (!key) return;
      this.touch(key, target);
      const first = !this.state.visited[key];
      this.state.visited[key] = (this.state.visited[key] ?? 0) + 1;
      if (this.isScene(key)) this.state.scene = key;
      else { this.state.scene = null; this.state.location = key; }
      if (first) this.trigger(key, "on-first-enter");
      if (!this.state.ended && this.here() === key) this.trigger(key, "on-enter");
    }

    here() { return this.state.scene ?? this.state.location; }

    blockedText(value, ctx) { return value === undefined ? "" : this.render(this.toText(value), ctx); }

    /* Everything the player can do now, numbered in the order it is shown. */
    options() {
      const here = this.here();
      if (!here || this.state.ended) return [];
      const list = [];
      const inScene = Boolean(this.state.scene);

      if (inScene)
        for (const key of this.refs(here, "choices")) {
          this.touch(key, here);
          const ctx = { self: key, pure: true };
          const enabled = this.test(this.rawField(key, "choose-if"), ctx);
          list.push({ kind: "choice", key, label: this.nameOf(key), enabled, reason: enabled ? "" : this.blockedText(this.rawField(key, "blocked"), ctx) });
        }

      for (const owner of inScene || here === Engine.START_FILE ? [here] : [here, Engine.START_FILE]) {
        const actions = pick(this.library.docs.get(owner).meta, "actions");
        const seen = {};
        for (const action of Array.isArray(actions) ? actions : []) {
          const ctx = { self: owner, pure: true };
          const raw = String(pick(action, "label") ?? "");
          seen[raw] = (seen[raw] ?? 0) + 1;
          const id = `${owner}#${raw}#${seen[raw]}`;
          if (pick(action, "once") && this.state.done[id]) continue;
          const enabled = this.test(pick(action, "if"), ctx);
          const blocked = pick(action, "blocked");
          if (!enabled && blocked === undefined) continue;
          list.push({ kind: "action", id, action, owner, label: this.render(raw, ctx), enabled, reason: enabled ? "" : this.blockedText(blocked, ctx) });
        }
      }

      if (inScene && this.state.location && !list.some((option) => option.enabled))
        list.push({ kind: "action", id: "return", action: { do: { return: true } }, owner: here, label: Engine.label("continue"), enabled: true, reason: "" });

      if (!inScene)
        for (const key of this.state.edges[here] ?? []) {
          if (!this.library.docs.has(key)) continue;
          this.touch(key, here);
          const ctx = { self: key, pure: true };
          const hidden = this.rawField(key, "hidden");
          if (hidden !== undefined && this.state.access[key] !== true && this.test(hidden, ctx)) continue;
          const enabled = this.state.access[key] ?? this.test(this.rawField(key, "access"), ctx);
          list.push({
            kind: "exit", key, label: this.nameOf(key), enabled, visited: Boolean(this.state.visited[key]),
            reason: enabled ? "" : this.blockedText(this.rawField(key, "blocked"), ctx) || Engine.label("inaccessible"),
          });
        }
      list.forEach((option, i) => { option.n = i + 1; });
      return list;
    }

    /* Do option number n. */
    take(n) {
      const option = this.options()[n - 1];
      if (!option?.enabled) return false;
      this.act(option.label, () => {
        if (option.kind === "exit") this.go(option.key);
        else if (option.kind === "action") {
          this.state.done[option.id] = (this.state.done[option.id] ?? 0) + 1;
          this.perform(pick(option.action, "do") ?? "", { self: option.owner });
        } else {
          const scene = this.state.scene;
          const keep = this.rawField(scene, "as");
          if (keep) this.state.vars[norm(keep)] = REF + option.key;
          this.trigger(option.key, "on-choose");
          if (!this.state.ended) this.trigger(scene, "on-choose");
        }
      }, option.action && pick(option.action, "free"));
      return true;
    }

    canUse(key) {
      return !this.state.ended && this.field(key, "on-use") !== undefined && this.test(this.rawField(key, "use-if"), { self: key, pure: true });
    }

    use(key) {
      if (!this.state.items[key] || !this.canUse(key)) return false;
      this.act(`${this.toText(this.rawField(key, "use-label") ?? Engine.label("use"))}: ${this.nameOf(key)}`, () => {
        if (norm(this.rawField(key, "kind") ?? "tool") === "consumable") {
          this.state.items[key]--;
          if (!this.state.items[key]) delete this.state.items[key];
        }
        this.trigger(key, "on-use");
      });
      return true;
    }

    /* One player decision: a new entry in the log, and a turn if the game is under way. */
    act(title, fn, free) {
      const underWay = this.state.location !== null;
      this.state.log.push({ title, turn: this.state.turn, lines: [] });
      if (this.state.log.length > 200) this.state.log.shift();
      fn();
      if (underWay && !free && !this.state.ended) {
        this.state.turn++;
        this.trigger(Engine.START_FILE, "on-turn");
        if (!this.state.ended) this.trigger(this.state.location, "on-turn");
      }
      this.drain();
    }

    begin() {
      this.state.begun = true;
      const [start] = this.refs(Engine.START_FILE, "start");
      if (!start) { problems.add("game.md needs a start: the scene or location where the game opens.", "game.md"); return; }
      this.state.log.push({ title: "", turn: 0, lines: [] });
      /* game.md's on-start: once, before the first place is entered (starting values, what the player starts with). */
      this.trigger(Engine.START_FILE, "on-start");
      if (this.state.ended) { this.drain(); return; }
      this.go(start);
      this.drain();
    }
  };
})();
