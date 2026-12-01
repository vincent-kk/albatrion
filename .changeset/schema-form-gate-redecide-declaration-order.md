---
"@canard/schema-form": patch
---

A pending field default now waits for another pending default that determines its eligibility or supplied value. For example, a default on a field gated by a sibling can wait for the sibling's own default even if that sibling is declared later. The dependency controls the wait in either order when the two defaults do not form a cycle.
