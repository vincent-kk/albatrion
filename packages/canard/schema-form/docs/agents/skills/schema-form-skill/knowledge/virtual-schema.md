# Virtual Schema

`options.virtual` groups sibling fields into one synthetic field with a single `FieldInput`, without changing the stored data shape. Canonical case: a date-range picker over separate `startDate`/`endDate` properties.

```typescript
{
  type: 'object',
  properties: {
    startDate: { type: 'string', format: 'date' },
    endDate: { type: 'string', format: 'date' },
  },
  options: {                       // sibling of `properties`, NOT inside it
    virtual: {
      period: {
        fields: ['startDate', 'endDate'],
        presentation: { FieldInput: DateRangeInput },  // optional
        controls: { /* … */ },          // optional
      },
    },
  },
}
```

Name the group differently from every real property of the same object, including properties declared in its `allOf`, `then`/`else`, `oneOf` and `anyOf` fragments or its `$ref` target, and the group's own `fields`. A collision throws `VirtualNameConflict` at form construction, because one path would name both the property and the group.

## Value Contract

- The virtual field's value is a **tuple ordered by `fields`**: `[startDateValue, endDateValue]`.
- `onChange(['2025-01-01', '2025-01-31'])` scatters the tuple back into the individual fields.
- The underlying fields remain individually addressable (`/startDate`) and are what actually gets stored — `virtual` changes presentation, not data shape. To read the grouped tuple, use `formRef.current?.findNode('/period')`, check the result with `isVirtualNode`, and read that node's `value`; the root `value` and `outputValue` retain the stored shape.

## Defaults and derived values for the members

A group's `controls.default` and `controls.derived` are declarations for its members, not a value of the group. `default` is a tuple as long as `fields`, whose element `i` is the default of member `i`; any other length throws `InvalidControlShape` at form construction. `derived` is one expression, with paths relative to the group like its `active`, that returns such a tuple; a result of another shape fails like a throwing `derived`, and the members keep their values. Element `i` beats member `i`'s own declaration, the fragments inside that member and what the parent's `controls.fields` declares for it, and loses to what the parent's fragments (`allOf`, `then`/`else`, `oneOf`, `anyOf`) declare for it. An `undefined` element still wins, so that member gets no default. While the group's `active` is false these declarations do not apply. A member that is inactive receives them when it becomes live.

## Require the stored fields

Declare the real names, such as `startDate` and `endDate`, in the object's `required` list. The virtual name is not emitted and the validator copy does not rewrite required; requiring `period` is not a substitute for requiring its stored fields. Group messages through the [section error recipe](error-feedback.md).

## Node Access

- Match tuple slots by the declared field name. `node.children` contains only active constituents, so its index is not the tuple index. Inactive or absent constituents contribute `undefined` to their own tuple slot.
For a group over `a` and `b`, this field-name pairing keeps an inactive `b` in its tuple slot:

```typescript
const fields = ['a', 'b'];
const slots = fields.map((name, index) => ({
  name,
  value: Array.isArray(group.value) ? group.value[index] : undefined,
  node: group.children?.find((child) => child.name === name),
}));
```

- From outside: `formRef.current?.findNode('/period')`, narrowed with the exported `isVirtualNode()` guard.

The virtual FieldInput's node and subtree visitors remain required, as do array operations on its constituents and virtualization `Placeholder` / `estimateHeight` callbacks. Their live-update contract follows [arrays and scale](./arrays-and-scale.md#render-level-virtualization-built-in). Narrow missing lookups before using them. The observation hooks' null/undefined support does not make those inputs optional, and a null JSON value, `NullNode`, or nullable schema does not mean the node reference is absent.

## Keep grouping separate from data ownership

Use a virtual field when one widget edits several existing siblings.
Use a real object schema when the submitted data must contain a nested object instead.
The distinction matters to server validation: visual grouping does not add a new property to the submitted value.
Read ordinary Form output for submission, and read the virtual node's `value` only when the application needs the synthetic group.
Do not submit both representations as separate sources of truth.

## Keep constituent errors actionable

An issue addressed to a stored field belongs to that field even when a grouped widget edits it.
The group can show a summary, but should identify which constituent the user must correct.
Pair each declared field name with the child whose `name` matches it; do not pair tuple positions with compressed child indices or infer names from labels.
Keep interaction and display policy centralized so the grouped widget does not reveal errors merely because it can read them.
The [interaction state recipe](interaction-state.md) explains touch, edit and loaded-value comparisons.

## Verify the group as an editor

Write a tuple through the group and check the ordinary output at both real property names.
Read each constituent directly and check that the grouped view follows it.
Validate the real required fields and check both the raw issue paths and the grouped message.
Check reset through the Form handle to ensure the group displays the loaded constituents instead of a separate React copy.
