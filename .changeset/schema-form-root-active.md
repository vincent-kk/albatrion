---
"@canard/schema-form": major
---

Breaking change — a condition or `false` in `controls.active` on the form root or any declaration in its `$ref` chain now raises `INVALID_CONTROL_SHAPE` at the offending schema path. Omit the setting or use the boolean `true`. The string `'true'` is an expression.

In 0.16.1, opening the form below with `enabled` set to `false` or switching it off hid every input. `getValue()` returned `undefined`. It returned data only after a call to `setValue` when switching the form off or while it was off.

A condition on an `allOf` fragment of the root now turns off only that fragment. In 0.16.1 a condition written inline there hid the whole form.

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
