---
type: location
actions:
  - label: Buy bread
    if: coin >= 1
    blocked: You have no coin.
    do:
      - stats: { coin: -1 }
      - gain: bread
  - label: Ask after the peddler
    if: flag(met-peddler)
    do:
      - say: The baker says the peddler only sells passes to people bound for the old gate.
      - learn: the-gate
  - label: Go home
    do:
      - go: "{{origin.home}}"
---
Three stalls and a well. The baker is the only one open this early.
