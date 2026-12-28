# Contract: Screen baselines

How the tests prove that a moved screen shows the same thing as before (FR-024, SC-003, R8).

## Recorder

```
Screens.snapshot(page) → { text, controls, focusOrder }
```

- **Visible**: rendered with a box larger than 0 × 0, not inside `[hidden]`, `inert` or a closed `<details>`
  (other than its `<summary>`), and not `visibility: hidden`.
- **Role**: the `role` attribute, else from the tag: `button`, `link` (a with href), `textbox` (input text,
  textarea), `combobox` (select), `checkbox`, `radio`, `tab`, `dialog`, `heading` + level, `list`, `listitem`,
  `img` (with alt).
- **Name**: `aria-label`, else `aria-labelledby` text, else a wrapping or `for` label's text, else the node's
  text, else `title`. Whitespace is normalised.
- **States**: whichever are true of `disabled`, `aria-expanded`, `aria-selected`, `aria-pressed`,
  `aria-checked`/`checked`, `aria-current`, `open`, `required`, `readonly`.
- **Value**: for text boxes and selects, the current value.
- **Focus order**: the names of tabbable nodes, following `tabindex` then document order.
- **Not recorded**: tag names other than through role, classes, ids, wrapper elements, inline styles, element
  order outside text and focus order. Those describe how markup is built, which FR-024 lets change.

## Scenarios

`tests/screens.test.js` defines each scenario as:

```
{ id: "advanced/phone/card-of-health", width: 360, height: 640, mode: "advanced",
  steps: [ ["open", "game-example/stats/health.md"], ["tab", "card"] ] }
```

Steps available:
- `open` (document path), `tab` (view id);
- `click` (selector), `type` (selector, text), `key` (key name);
- `flow` (start a quick flow for a kind), `step` (open a step), `popup` (open a field's pop-up);
- `mode` (advanced or workshop), `card` (open a Workshop card by id), `wait` (ms).

Every area lists the scenarios that reach each of its screens and their main states, at 360 × 640 and at
1280 × 800. At least these are covered:
- **Advanced editor**: every view of one document of each kind; the document list with a draft; the problems
  panel.
- **Quick flows**: every step of every kind's quick flow.
- **Pop-ups**: the condition, calculation and steps builders, at one and at two levels deep.
- **Seekers**: one seeker per kind.
- **Workshop mode**: the board, an open card of each kind, the "+ Pin" picker, the quest note, a celebration with
  reduced motion.

## Recording and comparing

- `tests/index.html?record=screens` runs the scenarios and shows one JSON object, keyed by scenario id, to copy
  into `tests/baseline/screens.json`. With `&only=<prefix>`, only matching scenarios are recorded and merged.
- Normally the test compares each scenario's snapshot with its baseline and fails on the first difference,
  naming the scenario, the field and both values.
- A scenario with no baseline fails ("record it before moving this area").
- A baseline may be re-recorded after a move only for differences in how markup was built, never in what the
  author sees. The commit message names the scenarios and the reason.
