---
"@canard/schema-form": patch
---

A value that `controls.inject` or `controls.derived` writes to a field that is inactive before and after the write is dropped, also when a parent object, an array or a virtual group carries it. The field keeps the value it retained, which `inactiveValues` shows, and returns with it.

If a rule writes a value and closes the field in the same step, the field retains that value. If the rule opens the field in the same step, the field first takes the value it retained, then its default, and the rule's value only when it has neither. To replace a retained value, write to the field after it has opened.

A field's own formula runs only while that field is active.
