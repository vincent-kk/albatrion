---
"@canard/schema-form": patch
---

Schema Form can reuse a successful decision from an `if` guard (the function a validator plugin returns from `compileGuard`) or a condition that calls context functions while its binding and every supplied input remain unchanged. Forms may see fewer calls, and calls may come in a different order. Decisions stay the same when guards and context functions return the same result for the same arguments. When a guard or context function throws, Schema Form retries the condition in every later operation that evaluates it and reports any failure that survives that operation.
