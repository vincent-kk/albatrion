---
"@canard/schema-form": major
---

Breaking change: a `controls.derived` expression that returns `NaN` leaves the field's value as it is. In 0.16.1 the result cleared the field, so emptying one number input also emptied every field calculated from it.

```ts
const schema = {
  type: 'object',
  properties: {
    price: { type: 'number' },
    total: { type: 'number', controls: { derived: '../price + 1' } },
  },
};
// { price: 1 } gives total 2; then price is cleared
// 0.16.1: getValue() → {}
// 1.0.0:  getValue() → { total: 2 }
```

To compute a value while an operand is missing, give the operand a fallback:

```ts
const derived = '(../price ?? 0) + 1';
```
