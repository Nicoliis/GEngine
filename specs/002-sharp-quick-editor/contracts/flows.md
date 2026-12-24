# Contract: Flows, the runner and the card

**Files**:
- `editor/flow.js`: the registry and the runner
- `editor/flows/*.js`: one file per type
- `editor/summary.js`
- `editor/views/card.js`

## Registry

```text
Editor.flows.register(type, { title(doc), steps: [Step] })
Editor.flows.get(type) -> Flow | null
Editor.flows.typeOf(doc, path) -> "item" | "location" | "scene" | "stat" | "lore" | "page" | "list" | "game"
```

The Step shape is in [data-model.md](../data-model.md).

**Flows and their steps** (Story 1 and Story 2):

| Type | Steps (* = optional) |
|---|---|
| item | type · name · description · kind · on-use (lines) · use-if* (condition lines) · passive* |
| location | type · name · description · connections (pick-many, create) · actions* (action sub-flow) · on-enter* (lines) |
| scene | type · name · description · offers (folder-or-pick, or actions) · as* · on-choose* (lines) |
| stat | type · name · info · start/max (number-pair, checked) · display · on-empty* (lines) |
| lore | type · name · text · taught-where* (pick places or actions; adds `learn` there) |
| page | type · name · text · on-choose* (lines) |
| list | type · name · lines (one field per line) |
| game | title · start (pick a place or scene, create) · on-turn* (lines) |
| action | label · if* (condition lines) · do (lines) |

## Runner

```text
Editor.flow.start(type, { name?, context?, folder? })   create mode
Editor.flow.editStep(path, stepId)                       a single step from a card
Editor.flow.resume(draftId)
Editor.flow.leave()                                      the current flow and the queue become drafts
```

The runner owns the work area while it is active. Each step screen shows, from top to bottom:

1. the progress mark ("3 of 6") and the summary parts so far;
2. the question (`ask`);
3. the step body, which scrolls on its own when it is long;
4. a bottom bar: **Back**, **Skip** (optional steps only), and **Next** (or **Done** on the last step). When every remaining step is optional, **Done** also appears beside Next.

**Behaviour**:
- Nothing moves on by itself (clarification 5). Enter is the same as Next.
- Next is blocked while `check` returns a problem, or while a line has an empty part. The problem is shown in plain words under the body.
- A banner names what is queued next ("Next: set up the stat Sanity · 1 more after this").

## Card view

`Editor.views.register({ id: "card", label: "Summary", order: -1, applies: readable and not a list, render })`

The card shows:
- the title;
- the summary parts as chips, each `<button>` opening `Editor.flow.editStep(path, part.step)`;
- "Also:" lines for what the flows cannot express, each opening `Editor.reveal({ path, trail, view })`;
- a row of buttons for the detailed tabs.

`app.js` opens every document on `card`, a list on `list`, and an unreadable one on `text`.

## Summary

```text
Editor.summary(doc, path) -> { title, parts: [{ text, step, trail }], also: [{ text, trail, view }] }
Editor.summary.sentence(doc, path) -> string     the parts joined: "Bread — consumable. When used: +5 Food, −2 Nerve."
```
