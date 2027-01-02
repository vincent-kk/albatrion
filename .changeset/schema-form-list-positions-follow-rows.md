---
"@canard/schema-form": patch
---

An expression that reads a position of a list, such as `/rows/0/v`, now follows the rows: when a row is inserted, removed or moved, it reads the row that stands at the position now. In 0.16 it kept the result it had for the former row. The same holds for conditions, also for one that asks whether a row is there (`/rows/0 === undefined`), and for expressions inside a row of the same list.

```ts
const jsonSchema = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: { type: 'object', properties: { v: { type: 'number' } } },
    },
    first: { type: 'number', controls: { derived: '/rows/0/v + 1' } },
  },
} as const;
// defaultValue { rows: [{ v: 5 }, { v: 2 }] }: `first` is 6.
// After the first row is removed: `first` is 3. In 0.16 it stayed 6.
```
