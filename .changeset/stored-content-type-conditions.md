---
'@canard/schema-form': patch
---

Whole-field `if` conditions that choose their field's type count eligible stored values consistently across loads, parent writes, and leaf writes. A `derived` rule on any branch excludes that address and its descendants, including values you enter or load. An excluded array contributes no length. An excluded item leaves its position empty and preserves the array length. Use `required` or `properties` to read a named property.
