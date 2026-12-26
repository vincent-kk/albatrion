---
"@canard/schema-form": patch
---

Form construction now accepts a conditional declaration fragment without a `type` when another declaration determines the property's type, including an `allOf` entry with `controls.active` that only adds `options` or `title` to a property whose own `controls.active` previously led to `UNKNOWN_JSON_SCHEMA`.
A property still fails to construct with `UNKNOWN_JSON_SCHEMA` when none of its declarations determines a type.
