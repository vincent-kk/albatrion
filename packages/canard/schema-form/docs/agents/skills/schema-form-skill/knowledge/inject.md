# inject

`inject` propagates a source field's value to other fields **once per change**; the targets stay user-editable afterward. Its sibling `derived` recomputes whenever one of its dependencies changes, replacing any value written to it; a value written to it directly stays until the next dependency change — picking between them is a value-ownership decision:

|                   | `inject`                      | `derived`                                               |
| ----------------- | ----------------------------- | ------------------------------------------------------- |
| Direction         | Source → targets              | Dependencies → this field                               |
| After propagation | Target freely editable        | Recalculated on each dependency change, replacing edits |
| Sync              | One-time per source change    | Continuous                                              |
| Use for           | Initial copy, default seeding | Always-computed values                                  |

```typescript
// inject: copy once, then independent
name: {
  type: 'string',
  controls: { inject: (value) => ({ '../nickname': value }) },
},

// derived: always computed
totalPrice: {
  type: 'number',
  controls: { derived: '(../price ?? 0) * (../quantity ?? 1)' },
},
```

## Handler Contract

The handler returns a map of **JSONPointer path → value**; relative (`../target`) and absolute (`/root/target`) paths can mix in one result. It is a plain function — branch inside it, return different maps, inject objects/arrays as values.

Each firing resolves its targets against the shape at its start. If one return both opens a terminal field and writes one of its future children, `FormErrorCode.InjectTargetMissing` refuses that entire return, including the switch. A return can close a branch and replace the container itself because that container already exists. To open a field and then write a child, return the switch in one firing and the child write in a later firing.

```typescript
source: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value !== undefined && value.length > 5
      ? { '../longTarget': value }
      : { '../shortTarget': value, '/audit/lastShort': value },
  },
},
```

The handler also runs when the form mounts, so it must accept an empty source value.

Each write remounts the target's input unless it declares `controlled: true` (`field-input.md`).

## Cycles

The form works in waves: every rule whose input changed reads the same values, then all their writes apply at once. It settles when a wave changes nothing, so a cycle that converges (the same value comes back) stops on its own, and a chain without a cycle settles however long it is. The number of rows or fields one rule fills does not count.

A cycle that does not converge ends after 1,024 waves. The whole write is then discarded, including the caller's own value and every automatic write, and the form keeps the values it had before. `diagnostics` becomes `degraded` with `exceededBudget: 'wave'`, and the write throws `Settlement budget exceeded at <path>`. The `details.participants` of the error lists the rules and conditions that changed in the last wave, which is where to look for the cycle.

Write a list in one return. A handler in a row that adds the next row, one per wave, can fail after 1,024 waves although it would end.

A list or a self-referencing schema that grows without end fails with `exceededBudget: 'structure'`, at 1,000,000 visible fields or 512 levels.

Design chains as DAGs.
