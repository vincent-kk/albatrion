---
"@canard/schema-form": patch
---

Schema Form can reuse a successful decision from an `if` guard (the function a validator plugin returns from `compileGuard`) or a condition that calls context functions while its binding and every supplied input remain unchanged. Forms may see fewer calls, and calls may come in a different order. Decisions stay the same when guards and context functions return the same result for the same arguments. When a guard or context function throws, Schema Form retries the condition in every later operation that evaluates it and reports any failure that survives that operation.

A context function that reads state outside the form therefore does not run again when only that state changes. Pass the state through `context` instead:

```tsx
// Before: the condition keeps its last answer after the store changes.
<Form
  jsonSchema={{
    type: 'object',
    properties: { note: { type: 'string', controls: { active: '@.isOpen()' } } },
  }}
  context={{ isOpen: () => store.open }}
/>;

// After: a change of `open` brings a new context, so the condition runs again.
<Form
  jsonSchema={{
    type: 'object',
    properties: { note: { type: 'string', controls: { active: '@.open === true' } } },
  }}
  context={{ open }}
/>;
```
