---
type: location
exits: places/gate
actions:
  - label: Travel on
    do:
      - go: /drawfrom(events)
  - label: Watch the sky
    once: true
    do:
      - go: /drawuniquefrom(events, tag=weather)
---
The road runs out of the village between hedges. Anything can come along it.
