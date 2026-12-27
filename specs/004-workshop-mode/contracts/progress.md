# Contract: Facts, health, quests, badges and the profile

These are pure modules: each one takes plain data and returns plain data. Only `profile.js` touches storage, and only `celebrate.js` and `workshop.js` touch the page.

```
Editor.workshop.facts(index, library, problems)   → facts           // R8
Editor.workshop.health(facts)                     → { percent|null, checks: [{ id, label, status, docs, say }] }
Editor.workshop.quests.chapter                    → [quest] (8, in order)
Editor.workshop.quests.current(facts, profile)    → quest | null
Editor.workshop.quests.suggest(facts, profile, hidden) → [quest] (≤ 3)
Editor.workshop.badges.list                       → [badge]
Editor.workshop.badges.newlyEarned(facts, profile) → [badgeId]
Editor.workshop.tools.list                        → [tool]
Editor.workshop.tools.unlocked(profile)           → Set(toolId)
Editor.workshop.tools.offered(profile, quest)     → Set(toolId)   // unlocked + quest.unlocks + quest.uses while the quest is in progress
Editor.workshop.profile.get() / .update(fn) / .startOver() / .unlockAll() / .rank()
```

## After every check (`Editor.app.onCheck`)

1. `facts` is recomputed.
2. `health` is recomputed, and the meter is redrawn if it changed.
3. For each chapter quest whose `done(facts)` just became true, its id is added to `profile.questsDone` (if it was not there), its tools to `unlocked`, and the stamp plays. **Try it** is offered.
4. `badges.newlyEarned` are written to `profile.badges` with the game title and today's date, then celebrated one by one.
5. The note shows `quests.current`, or the suggestions once the chapter is done or skipped.

Drafts are not in `library`, so they never reach any of this.

## Guarantees (tested in `tests/facts.test.js` and `tests/profile.test.js`)

- `game-example/`: health 100%, every check `pass` or `na`, and every chapter quest done.
- `tests/broken/places/island.md` → the reachability check fails and names it. `dead-end.md` → the dead-end check fails.
- A fresh game built step by step in a test turns quests 1–8 done at their own steps, and not before.
- Undoing the change that completed a quest shows it undone again. `profile.questsDone` keeps it, so the rank and the tools do not drop.
- A profile that cannot be stored works in memory and says so once.
- Two tabs: an `update` in one is seen by the other's next `get()` (through the `storage` event).
