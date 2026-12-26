---
"@canard/schema-form": patch
---

`omitEmpty` keeps an accepted `Date`, `File` or other non-plain object in the output even when it has no own keys. Among accepted values, only empty strings, empty arrays and empty plain objects count as empty for this option.
