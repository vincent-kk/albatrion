---
"@canard/schema-form": patch
---

Input definitions are re-evaluated when a field's misfit or schema-required state changes. The `misfit` hint marks a stored value that the field cannot read, with an exception for a non-nullable scalar array item holding `null`. A successful scalar conversion counts as a reading. Definitions using these hints can select a different input at the same path.
