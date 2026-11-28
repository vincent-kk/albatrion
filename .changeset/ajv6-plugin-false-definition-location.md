---
"@canard/schema-form-ajv6-plugin": patch
---

An error raised by a `false` schema reached through `$defs`, `dependentSchemas` or `prefixItems` is now reported at the value it rejects, as the AJV 8 plugin reports it, instead of at the parent value with a rejected key. A definition named like a keyword, such as `$defs.properties` or `$defs.items`, was read as that keyword, so the error appeared on the parent field; the three AJV plugins now turn the same validator error into the same issue.
