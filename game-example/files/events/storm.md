---
type: scene
tags: weather
actions:
  - label: Take shelter
    do:
      - stats: { food: -1 }
      - return: true
---
The sky turns the colour of slate, and the rain comes all at once.
