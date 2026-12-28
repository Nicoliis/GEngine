# Quickstart: validating Pulls, Tags and Kept Values

Run `start.bat`; the editor is at `http://127.0.0.1:8000/editor/`, the tests at `http://127.0.0.1:8000/tests/`.

## 1. Automated checks

```powershell
powershell -ExecutionPolicy Bypass -File tests\headless.ps1
```

Expected: every test passes except the 5 phone-width checks that failed before feature 005; the new
`tests/pulls.test.js`, engine and checker tests pass; all screen baselines match, including the new scenarios
(record them with `tests\record-screens.ps1 -Only workshop/` after adding the scenarios, before changing anything
else).

## 2. In Workshop mode (360 px with touch, then desktop)

1. **Tags**: make three small item or page cards, pin **Tags** on each, add "foe" (and "night" on two). The
   second card offers "foe (1)". Open one file in the advanced editor: `tags: foe, night`.
2. **Pull**: on the game card, **+ Pin › Pull from…**: *one, never twice*, *elements tagged foe*, store into
   `foe`. The pin says "3 can be pulled". The file has `foe: /drawuniquefrom(tag=foe)`.
3. **Use it**: on a place, **+ Insert** in the text › *foe*: the text gets `{{foe}}`. Play three runs: the foe
   changes.
4. **Values**: on each foe card, **+ Pin › Values**: *strength is 3* (2, 5). On the place, add a result
   *Only if Nerve is at least foe's strength*. Play: the check follows the foe pulled.
5. **Own values**: on a page, Values *price is 4*; *Player can* "Pay" *only if* *Coin is at least its price*,
   result *take away its price* Coin. The file has `coin >= price` and the step with `price`.
6. **Quests**: in **📜 Quests**, start "Let chance decide who you meet" and "Give something a price"; Done ✔
   completes each once its steps are done.

## 3. Plain-words checks

- A pull from a tag nobody has: the pin says "Nothing is tagged … yet".
- Store into `coin` (a stat): the pin says the name is taken and offers another.
- Remove the value a check reads: the card says "not found".
