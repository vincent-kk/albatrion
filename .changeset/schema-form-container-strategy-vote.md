---
"@canard/schema-form": major
---

Existing forms change behavior when selected declarations disagree or a gate changes the editing strategy, so keep an explicit `options.terminal: false` selected wherever the form must keep child fields. To keep one whole-value input, remove the selected branch vote and keep a terminal vote selected.

Two selected declarations with opposite flags now give a branch in either order. In a custom input, check `node.strategy` for the current editing shape. A gate can now switch a field between children and one whole-value input without replacing the node handle. Forms that previously failed to construct because of `TerminalStrategyMismatch` can use that switch. The delivered input is replaced when its strategy changes.

A field whose `type` lists `object` or `array` beside another kind is a terminal while its value is neither, and while no selected declaration gives it child fields. Otherwise it is a branch. Its strategy can therefore change on the first character that the user types, so its input stays mounted across that change. A custom `FieldRenderer` that reads `node.strategy` must keep the same elements around `Input` for both strategies of such a field. Otherwise React replaces the input and the user loses the caret.

The development warnings for locks on objects that can have child fields and for ignored keys below terminal fields, along with the `controls.fields` target check, follow the same strategy vote.

```ts
// Before: an explicit overlap could use the last flag and edit the whole value.
const details = {
  type: 'object',
  options: { terminal: false },
  properties: { quantity: { type: 'number' } },
  allOf: [{ options: { terminal: true } }],
} satisfies JSONSchema;
```

```ts
// After: allow the overlay to switch an abstaining base to one input.
const schema = {
  type: 'object',
  properties: {
    oneInput: { type: 'boolean' },
    details: {
      type: 'object',
      properties: { quantity: { type: 'number' } },
    },
  },
  allOf: [
    {
      controls: { active: './oneInput' },
      properties: { details: { options: { terminal: true } } },
    },
  ],
} satisfies JSONSchema;
```

On close, the terminal value contains the children's accepted local readings before output omission. An omitted empty string can reappear in output, and an unread array position keeps its index and stays `undefined`. An effective whole replacement at closure supplies its own payload. On open, the terminal's local value supplies the new children. Accepted portions are protected, and missing or unread portions can take those children's defaults. A whole write to a terminal replaces its payload membership. A merge preserves omitted keys.

An `inject` firing that opens a terminal and writes a child simultaneously is refused in full with `FormErrorCode.InjectTargetMissing`. A firing that closes a branch can write the container itself in the same return. To open and write the child, return the opening switch in one firing and the child write in a later firing.
