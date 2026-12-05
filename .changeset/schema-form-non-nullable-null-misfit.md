---
"@canard/schema-form": major
---

In this breaking change, an object or array field that rejects `null` leaves that `null` out of the form's output. A branch treats the source as empty and can admit child defaults. A terminal input reads `undefined` for the rejected value. When the source remains unread, the field reports misfit through `node.isMisfit` and `FormWarningCode.Misfit`. The validator receives the resulting form output, which may omit an empty property.

If null is part of the data, declare it in the schema. A custom input for a nullable container handles `null` before using `value.map(…)` or `Object.keys(value)`.

```ts
// Before: relying on the load to preserve null for an array field
const jsonSchema = { type: 'array', items: { type: 'string' } };
const defaultValue = null;
```

```ts
// After: explicitly allow null as data
const jsonSchema = { type: ['array', 'null'], items: { type: 'string' } };
const defaultValue = null;
// getValue() → null
```
