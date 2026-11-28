---
"@canard/schema-form-ajv6-plugin": patch
---

Errors from a `false` definition named `properties` or `items` under `$defs` now stay at the value they reject. The same applies to a schema under `dependentSchemas` whose name resembles a child keyword. An error at a `prefixItems` position is reported at its parent with the rejected position in `rejectedKey`. The AJV 6, 7 and 8 plugins now use the same schema location rules to make these placement decisions.
