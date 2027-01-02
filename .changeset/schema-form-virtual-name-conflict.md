---
"@canard/schema-form": patch
---

A form that declares an `options.virtual` group with the name of a real property of the same object now fails at construction with `FormErrorCode.VirtualNameConflict`. Before, such a form mounted, and the field's schema could lose the group's declaration after an unrelated write.

The rule covers properties that the object's `allOf`, `then`/`else`, `oneOf` and `anyOf` fragments and its `$ref` target declare, and a group named like one of its own `fields`. A group named like a property of another object, such as a nested one, is unaffected. To migrate, rename the group:

```ts
// Before: the group `x` collides with the property `x`.
{
  type: 'object',
  properties: { x: { type: 'string' }, a: { type: 'number' }, b: { type: 'string' } },
  options: { virtual: { x: { fields: ['a', 'b'] } } },
}
// After: the group has a name of its own; read it at `/pair`.
{
  type: 'object',
  properties: { x: { type: 'string' }, a: { type: 'number' }, b: { type: 'string' } },
  options: { virtual: { pair: { fields: ['a', 'b'] } } },
}
```
