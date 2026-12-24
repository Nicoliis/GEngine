---
type: scene
tags: trade
actions:
  - label: Buy a pass
    if: coin >= 2
    blocked: Two coins, the peddler says.
    do:
      - stats: { coin: -2 }
      - gain: pass
      - flag: met-peddler
      - return: true
  - label: Walk on
    do:
      - return: true
---
A peddler with a cart full of keys, seals and stamped papers waves you over.
