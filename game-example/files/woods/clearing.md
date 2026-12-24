---
type: location
adjacent: ./hollow
actions:
  - label: Read the old marker
    if: flag(lamp-lit)
    do:
      - if: nerve >= 2
        then:
          - if: has(bread)
            then:
              - say: You eat while you read, and the words come easily.
              - learn: old-song
            else:
              - say: Your stomach growls, but you read to the end.
              - learn: old-song
        else:
          - say: The letters swim in the lantern light. You cannot make yourself read them.
  - label: Light the way home
    once: true
    do:
      - connect: [places/village, woods/hollow]
      - say: You hang rags on the branches all the way back to the village.
  - label: Finish the errand
    if: knows(old-song)
    do:
      - unlock: lamplighter
      - end: { title: The lamp is lit, text: "You sing the old song and the lamp catches. The village will see it tonight." }
---
The lamp stands on a post in the middle of the clearing, cold. A stone marker leans beside it.
