---
"@canard/schema-form": major
---

Breaking change: a value that arrives for a field that is off no longer waits for the field. Two cases still hand it over, both only for a field with its own `controls.active`: loaded data, and a value inside an object that the write brings where the form had none, such as an optional address or the first `setValue` on a form without any value. In 0.16 `defaultValue` handed such a value over in both constructs, and `setValue` did so for a field with its own `computed.active`.

Any other value now stays in the form value as an undeclared key, where conditions and formulas can read it, and disappears when the field turns on. The value a field held itself before it turned off still returns with it.

To keep loaded data for a field that starts off, move the field out of the branch:

```ts
// Before: the branch of 0.16 kept a loaded fieldB until `type` became 'B'.
const before = {
  type: 'object',
  properties: { type: { type: 'string', enum: ['A', 'B'] } },
  oneOf: [
    { computed: { if: "./type === 'B'" }, properties: { fieldB: { type: 'number' } } },
  ],
};

// After: the field keeps it with its own condition.
const after = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['A', 'B'] },
    fieldB: { type: 'number', controls: { active: "../type === 'B'" } },
  },
};
```

To hand over a value later, turn the field on first and write the value afterwards.
