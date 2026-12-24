---
type: location
adjacent: places/b
exits: places/dead-end
actions:
  - label: Look for the twin
    if: has(twin)
    do:
      - say: Which one?
---
Case: the start. Its action names "twin", which two documents share.
