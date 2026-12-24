---
type: location
# the errand starts and ends here
adjacent: places/market, places/road
on-first-enter:
  - let: { greeting: /drawfrom(greetings) }
---
A neighbour leans on a fence. "{{greeting}}"

Everyone knows the lamp is out. Fewer people know about [[the-gate]].
