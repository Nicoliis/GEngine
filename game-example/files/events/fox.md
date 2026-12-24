---
type: scene
actions:
  - label: Chase it off
    do:
      - if: has(bread)
        then:
          - lose: bread
          - say: The fox gets away with a loaf.
        else:
          - say: The fox sniffs your empty satchel and trots off.
      - return: true
---
A fox steps out of the hedge and looks straight at your satchel.
