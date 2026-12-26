---
"@canard/schema-form": major
---

Breaking change — a condition or `false` in `controls.active` on the form root or any declaration in its `$ref` chain now raises `INVALID_CONTROL_SHAPE` at the offending schema path. In 0.16.1 a false condition could hide every input while `getValue()` still returned data. Omit the setting or use the boolean `true`. The string `'true'` is an expression. Conditions on `allOf` fragments still control those fragments.

To hide the whole form, render it only when it should be available.

```tsx
// Before (0.16.1)
const fields = { name: { type: 'string' } } as const;
const schema = {
  type: 'object',
  properties: fields,
  computed: { active: '@.enabled' },
} as const;
<Form jsonSchema={schema} context={{ enabled }} />;
```

```tsx
// After
const schema = { type: 'object', properties: fields } as const;
enabled ? <Form jsonSchema={schema} /> : null;
```

To keep the form mounted, put the fields in an object and set `controls.active` on that object. This adds the object's key to their paths and nests their values under that key.
