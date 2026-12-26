---
"@canard/schema-form": minor
---

Every expression, `watch` path and `inject` handler now sees the same value at a path, also where the path has no field. The value can be a key the schema does not declare, or one written under the name of a hidden field or of a field in a branch that does not apply.

```ts
const jsonSchema = {
  type: 'object',
  properties: {
    note: { type: 'string', controls: { visible: '../tier === 1' } },
    next: { type: 'number', controls: { derived: '../tier + 1' } },
  },
} as const;
// defaultValue { tier: 1 }: `note` is visible and `next` is 2.
// After a merge of { tier: 4 }: `note` is hidden and `next` is 5.
```

The value is read as it was written. No field converts it, so the text `'1'` does not equal the number 1. The value a hidden field keeps for its return stays unread.
