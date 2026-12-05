---
'@canard/schema-form': patch
---

Whole-field `if` conditions that choose a field's type read its stored fields consistently when you load the form, write the whole field, or edit a child. A `derived` rule on any branch excludes that field and its children, including values you enter or load there. A `derived` rule on the field being checked or on an ancestor makes the whole field unread. A derived array contributes no length. A derived array item leaves its position empty and preserves the array length. To read a field that has a `derived` rule, name the property in the `if` using `required` or `properties`.
