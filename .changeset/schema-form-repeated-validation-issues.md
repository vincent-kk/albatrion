---
"@canard/schema-form": patch
---

A validation issue that a validator reports more than once is now kept once. When two `oneOf` or `anyOf` branches name the same definition for a field, a validator checks the definition once per branch and can report identical issues; where the definition refers to itself, a value at the fourth level could show the same message eight times. `node.errors`, `globalErrors`, the result of `validate()` and `getErrors()`, and the `errors` of the `ValidationError` a submit throws now hold the first of them, in the validator's order.

Issues are the same only when everything in them is equal, including `details` and `source`. Two issues that differ in anything both stay. If you count issues to know how many branches failed, read the branches from the schema instead.
