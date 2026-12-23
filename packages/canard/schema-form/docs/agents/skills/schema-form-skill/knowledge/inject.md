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

A cycle is not detected. Each settlement re-runs rules until no source value changes; a cycle that converges (the same value comes back) stops on its own. One `inject` declaration may fire at most 64 times along a causal chain and at most 512 times across the branches spawned by its first firing, including firings whose handlers throw.

A field that appears indirectly in the same round as a rule's write counts as a descendant of the rules whose writes changed the form in that round. This includes a row that a calculated list gains, a field that a condition opens, and a field inside a written item that the written value leaves out. Its firings of a rule whose write changed the form in that round count toward that rule's two allowances, as if the earlier firing had created the field. When the group's total would exceed 512, the form raises the budget error naming the fields due to fire in that group (after one earlier firing, 511 new fields in that group fit within the total allowance and 512 do not). To avoid sharing the allowance of a rule that fired alongside the write, compute the list's length from caller data with `derived`, let the caller write the length, or include the field in the items the rule writes.

Data you load or supply through `defaultValue` or `setValue` costs nothing against the 512-firing allowance, so 5,000 loaded rows can each fire the same rule once because each row starts its own count.

When a layer would exceed either allowance, the whole write is discarded, including the caller's own value and every automatic write, and the form keeps the values it had before. `diagnostics` becomes `degraded` with `exceededBudget: 'inject'`, and the write throws `Settlement budget exceeded at <path>`. The `onError` diagnostic that accompanies the thrown message lists in `details.members` the paths of every field due to fire in a chain or group that would exceed its allowance. Design chains as DAGs.
