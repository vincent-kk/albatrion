---
"@canard/schema-form": major
---

In this breaking change, an empty non-nullable scalar item in a branch array publishes `undefined` if the position survives trimming, and `JSON.stringify` writes it as `null`. An object or array item without a value, or with a source its type cannot read, also publishes `undefined`. `omitEmpty` defaults to false for a direct array item, so an item keeps its `''`, `{}` or `[]`. The item reads `undefined`. A stored `null` leaves `node.isMisfit` off at a scalar item, and turns it on at an object or array item whose type does not accept `null`. The validator still sees the position and can report a type error.

In 0.16.1 a loaded `null` at such a position became `''` for a string item, `NaN` for a number item and `false` for a boolean item.

A loaded `null` takes the item default when one applies. A live clear stays empty until the field appears again. Preserve explicit `null` as a value by declaring it in the item schema. For example, change a boolean item schema from `{ type: 'boolean' }` to `{ type: ['boolean', 'null'] }` if consumers need to distinguish `null` from `false`:

```ts
// Before, using a non-nullable boolean item schema
const items = { type: 'boolean' };
const defaultValue = [true, null];
// same schema: getValue() → [true, undefined], type error at /1
```

```ts
// After, preserving a deliberate null as valid data
const items = { type: ['boolean', 'null'] };
const defaultValue = [true, null];
// getValue() → [true, null], valid
```

`push()` and `insert(index)` without a value give the item its default. Without a default, an item whose types are exactly `object` or exactly `array` starts as `{}` or `[]`, and every other item starts without a value. A nullable object item started as `{}` in 0.16.1 and now starts as `undefined`. Pass the empty object when the row needs one:

```ts
const items = { type: ['object', 'null'], properties: { name: { type: 'string' } } };
// Before: rows.push() → [{}]
// After:  rows.push() → [undefined]
//         rows.push({}) → [{}]
```
