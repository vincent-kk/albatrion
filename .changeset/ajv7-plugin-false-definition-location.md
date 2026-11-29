---
"@canard/schema-form-ajv7-plugin": patch
---

Keep each `false schema` issue's `dataPath` at the value AJV rejected. Use that pointer to identify the value, including an array item or a property rejected through a reference, since these issues omit `rejectedKey`. For a rejected property name from `propertyNames`, use the containing object's `dataPath` and the name in `rejectedKey`.
