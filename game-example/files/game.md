---
title: The Lamplighter's Errand
start: scenes/arrival
on-turn:
  - if: turn() % 2 = 0
    then:
      - stats: { food: -1 }
labels:
  stats: Condition
  inventory: Satchel
theme: { accent: "#c8902e", scheme: dark }
---
# The Lamplighter's Errand

The lamp beyond the old gate has gone out, and the village has sent you to light it again.
Pack what you can carry. The road is short, but it is longer when you are hungry.
