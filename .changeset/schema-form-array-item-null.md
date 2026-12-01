---
"@canard/schema-form": major
---

In this breaking change, an empty non-nullable scalar item in a branch array uses a `null` output placeholder if the position survives trimming. The item reads `undefined`, and a stored `null` at that position leaves `node.isMisfit` off. The validator still sees the placeholder and can report a type error.

A loaded `null` takes the item default when one applies. A live clear stays empty until the field appears again. Preserve explicit `null` as a value by declaring it in the item schema. For example, change a boolean item schema from `{ type: 'boolean' }` to `{ type: ['boolean', 'null'] }` if consumers need to distinguish `null` from `false`:

```ts
// Before, treating a loaded null as false
const items = { type: 'boolean' };
const defaultValue = [true, null];
```

```ts
// After, preserving a deliberate null as valid data
const items = { type: ['boolean', 'null'] };
const defaultValue = [true, null];
// getValue() → [true, null]
```
