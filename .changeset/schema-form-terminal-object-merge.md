---
"@canard/schema-form": major
---

`SetValueOption.Merge` now preserves omitted keys in an object field rendered by a single input. This breaking change also applies to object fields declared with `options.terminal: true`.

Given a custom input whose object field holds `{ city: 'a', zip: '1' }`, the same call produces a different result:

```ts
// Before: { city: 'x' }
node.setValue({ city: 'x' }, SetValueOption.Merge);

// After: { city: 'x', zip: '1' }
node.setValue({ city: 'x' }, SetValueOption.Merge);
```

To replace the object and remove omitted keys, write without the option:

```ts
node.setValue({ city: 'x' });
```
