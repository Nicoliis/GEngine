# Quickstart: validating Weighted Tables

## 1. Automated checks

```powershell
powershell -ExecutionPolicy Bypass -File tests\headless.ps1
```

Expected: everything passes except the 5 phone-width checks known before feature 005; new engine, checker and
`tests/tables.test.js` tests pass; screen baselines match (new `workshop/<size>/tables` scenarios recorded once
the card exists).

## 2. In Workshop mode (360 px with touch, then desktop)

1. Unlock Tables (quest "Make some things rarer than others", or ⋯ › Your profile › Unlock everything).
2. **+ New card › Table** "Chest loot". **+ element** Gold ring, weight 1; **+ tag** common-loot, weight 10;
   **+ nothing**, weight 5. Each row shows its chance; the tag row says how many share it.
3. Type another weight: every chance changes at once. Open the file in the advanced editor: `entries:` with the rows.
4. On a place, **+ Pin › Pull from… › A table… › Chest loot**, store into `found`; **+ Insert** `found` in its text.
5. In a "Player can" action, **+ Add a result › Give one from a table… › Chest loot**. Play it several times in one
   run: different items, sometimes nothing.
6. Make "Rare loot" and add it as a row of "Chest loot"; then add "Chest loot" as a row of "Rare loot": the
   problems say a table reaches itself.
