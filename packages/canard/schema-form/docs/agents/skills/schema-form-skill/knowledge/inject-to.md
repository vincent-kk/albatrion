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

A cycle is not detected. Each settlement re-runs rules until no source value changes; a cycle that converges (the same value comes back) stops on its own. One `injectTo` declaration may fire at most 64 times along a causal chain and at most 512 times across the branches spawned by its first firing, including firings whose handlers throw. Data you load or supply through `defaultValue` or `setValue` costs nothing against the 512-firing allowance, so 5,000 loaded rows can each fire the same rule once because each row starts its own count.

When a rule's write makes a calculated list gain rows or a condition open a field, firings on those new fields count toward the allowance of matching rules that fired alongside the write. If a rule writes a calculated list's length and 512 or more new rows appear at once carrying a rule that already fired in that round, the form raises a budget error naming those rows. To avoid this, use `derived` to compute the length or let the caller write it. A rule on a directly written list item uses the allowances carried by the rule that writes that item, and a rule on a field left out of the write that then appears inside the item shares the allowances of matching rules that fired alongside the write.

When a layer would exceed either allowance, the caller's write is kept, every automatic write from that settlement is reverted, `diagnostics` becomes `degraded` with `exceededBudget: 'inject'`, and the write throws `Settlement budget exceeded at <path>`. The `onError` diagnostic that accompanies the thrown message lists in `details.members` the paths of every field due to fire in a chain or group that would exceed its allowance. Design chains as DAGs.
