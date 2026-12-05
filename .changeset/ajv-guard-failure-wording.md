---
"@canard/schema-form-ajv6-plugin": patch
"@canard/schema-form-ajv7-plugin": patch
"@canard/schema-form-ajv8-plugin": patch
"@canard/schema-form": patch
---

The English and Korean AJV READMEs document how the Form handles a condition that AJV cannot compile. Both development and production mounts leave the Form degraded with neither branch applied, report `GUARD_FAILED` through `onError`, and raise the error to the host. If a later write still fails the guard, the Form reports and throws it again. The `@canard/schema-form` agent skill notes that custom keywords on the instance decide `if` conditions.
