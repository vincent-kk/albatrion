# injectTo

`injectTo` propagates a source field's value to other fields **once per change**; the targets stay user-editable afterward. Its sibling `derived` recomputes whenever one of its dependencies changes, replacing any value written to it; a value written to it directly stays until the next dependency change — picking between them is a value-ownership decision:

|                   | `injectTo`                    | `derived`                                               |
| ----------------- | ----------------------------- | ------------------------------------------------------- |
| Direction         | Source → targets              | Dependencies → this field                               |
| After propagation | Target freely editable        | Recalculated on each dependency change, replacing edits |
| Sync              | One-time per source change    | Continuous                                              |
| Use for           | Initial copy, default seeding | Always-computed values                                  |

```typescript
// injectTo: copy once, then independent
name: {
  type: 'string',
  controls: { injectTo: (value) => ({ '../nickname': value }) },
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
    injectTo: (value: string | undefined) => value !== undefined && value.length > 5
      ? { '../longTarget': value }
      : { '../shortTarget': value, '/audit/lastShort': value },
  },
},
```

The handler also runs when the form mounts, so it must accept an empty source value.

Each write remounts the target's input unless it declares `controlled: true` (`field-input.md`).

## Cycles

A cycle is not detected. Each settlement re-runs rules until no source value changes; a cycle that converges (the same value comes back) stops on its own. The budget is 64 charged attempts of one declaration along one lineage: each firing of an `injectTo` declaration costs one for its field, a firing whose handler throws included, and a field that a rule's write creates inherits the count. The 65th attempt exceeds the budget: the caller's write is kept, every automatic write from that settlement is reverted, `diagnostics` becomes `degraded` with `exceededBudget: 'inject'`, and the write throws `Settlement budget exceeded at <path>`. Design chains as DAGs.
