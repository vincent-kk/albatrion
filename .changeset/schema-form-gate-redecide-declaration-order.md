---
"@canard/schema-form": patch
---

A pending field default now waits for another pending default that determines its eligibility or supplied value. For example, a default on a field gated by a sibling can wait for the sibling's own default even if that sibling is declared later. The dependency controls the wait in either order when the two defaults do not form a cycle.

When a condition reads a field that another part of the same load creates or changes, the form re-evaluates the condition so the selected default or schema does not depend on sibling declaration order. This includes reads through a function call or a computed property access. A function called by the condition, such as a form context function, can run more than once in a single load or write.
