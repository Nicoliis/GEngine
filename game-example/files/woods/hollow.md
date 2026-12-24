---
type: location
on-enter:
  - unflag: lamp-lit
  - say: The wind takes your flame.
---
A dip between roots, where the wind gathers.

{{if flag(lamp-lit)}}Your lantern throws the roots' shadows up the bank.{{else}}It is too dark to see where the roots end.{{end}}
