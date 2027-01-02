---
"@canard/schema-form": patch
---

A form no longer fails with `Missing behavior for number/branch` when a place that always holds a number, a string, a boolean or `null` is also declared as an object or an array by a condition. The common case is a list whose `items` are numbers and whose `prefixItems` declares an object in an `allOf` entry gated by `controls.active`: the form failed as soon as the list had a first row, also while the condition was off. The row is now a number while the condition is off. While the condition is on, the two declarations conflict, which is reported as `FormErrorCode.SharedNodeConflict`, as it is for a field.
