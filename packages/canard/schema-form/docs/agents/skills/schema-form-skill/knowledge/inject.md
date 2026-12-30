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

The second argument describes the field: `dataPath`, `schemaPath`, `jsonSchema`, `parentValue`, `parentJSONSchema`, `rootValue`, `rootJSONSchema` and the form `context`. `schemaPath` is the place of the declaration that holds the handler, such as `#/allOf/0/properties/source` for a handler in an `allOf` entry. The three schemas show what `node.jsonSchema` shows, with the children that are there when the handler runs. Read `properties` inside the handler: the first read after it returned gives `undefined`.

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

The entries of one return apply in the order you return them. The types a field accepts, and what the entries before left there, decide what each name of a path is:

- A name your schema does not declare stays as an extra key of its object, like an extra key in the initial data. Nothing is reported, and `undefined` removes the key.
- A list takes positions only, written without a leading zero. Where a field takes an object and a list, or your schema declares nothing, a number is a position while a list stands there and an object key otherwise: `{ '/t/0': 9 }` in a form without `t` leaves `t: { 0: 9 }`.
- **A path that leads nowhere is an error**, `FormErrorCode.InjectTargetMissing`: a name below a field that takes neither an object nor a list, such as `/count/note` below a number, or a name at a list, such as `/rows/note`. The entry is dropped, the field keeps its value and nothing is created on the way; the input and the other entries stay.
- **A list position that does not exist is the same error**, whether the names after it are declared or not. Objects and lists on the way to the position are still created: `{ '/tags/0': 9 }` leaves `tags: []` when `tags` is a list without a value.
- An address no form can have is the same error: a step below a virtual group, such as `/period/0`, or an operator such as `@` or `*`.

One return reports one error, for the first failed entry in the order of the return. If a handler runs again within the same input, only its last run reports. `setValue` throws the error after the input was applied. At the mount the form still appears, with `diagnostics.status` `degraded`: `onError` receives the error once, and the browser reports it once as an uncaught error, which no `try` around the render catches.

A value that contains itself fails the whole return, as a handler that throws does (`FormErrorCode.ExpressionThrew`): no entry is applied, also none before it, and a missing position in the same return is not reported.

A write to a position never adds a row, so give the whole list. A position is looked up in what the earlier entries of the return left, so a later entry can go into a row that an earlier one gave, and finds no row where an earlier one shortened the list:

```typescript
title: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value === undefined
      ? {}
      : { '/rows': [{ name: 'first' }, {}], '/rows/1/name': value },
  },
},
```

A handler runs when its field appears, when the value of the field changes, and when it becomes the applied handler of the field. The last case needs no change of the value: if two fragments declare `inject` for one field, a switch from one to the other runs the second handler at once, and a fragment that turns on again runs its handler again. Each run writes over what the user has entered at the targets. A handler that stays the applied one does not run when another fragment turns on or off, when the same value is written again, or when another value that it reads changes.

The handler also runs when the form mounts, so it must accept an empty source value, as the guard above does. **At the mount, the loaded data wins**: a loaded field keeps its value, and a loaded list keeps its rows and its length. A form that opens with `{ title: 'last', rows: [{ name: 'keep' }] }` still has that one row; the next change of `title` replaces the list.

## Fields Behind a Condition

A handler writes to the form it saw, before its own writes turn anything on. Where a condition hides the target, the place that declares the field decides:

```typescript
preset: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value === 'loan'
      ? { '/plan': { kind: 'loan', limit: 500, rate: 3 } }
      : {},
  },
},
plan: {
  type: 'object',
  properties: {
    kind: { type: 'string' },
    // Declared here with its own condition: takes the 500 together with `kind`.
    limit: { type: 'number', controls: { active: "../kind === 'loan'" } },
  },
  allOf: [
    {
      // Declared only by the branch that `kind` turns on: `rate` stays empty.
      controls: { active: "./kind === 'loan'" },
      properties: { rate: { type: 'number' } },
    },
  ],
},
```

- **A field that only a branch declares (`oneOf`, `anyOf`, `then`, `else`, a conditional `allOf` entry) never takes a value from the write that turns the branch on.** Until then its name is an extra key, and the key disappears when the branch applies. Nothing is reported. `setValue` with the same object does fill it. In a handler, declare the field in `properties` with its own condition as above, or write it from the handler of the key that chooses the branch (`kind`).
- A field that turns on takes the value it kept from before first, then its default, and the handler's value only when it has neither.
- A field that stays hidden ignores a value written into an object that stays. It keeps the value for later when the write creates that object, or gives the list around it.
- A list a handler gives ends what the hidden fields of its rows had kept, also when the rows look the same. An object given in the place of an object does not.

Each write remounts the target's input unless it declares `controlled: true` (`field-input.md`).

## Cycles

The form works in waves: every rule whose input changed reads the same values, then all their writes apply at once. It settles when a wave changes nothing, so a cycle that converges (the same value comes back) stops on its own, and a chain without a cycle settles however long it is. The number of rows or fields one rule fills does not count.

A cycle that does not converge ends soon after 1,024 waves. The whole write is then discarded, including the caller's own value and every automatic write, and the form keeps the values it had before. `diagnostics` becomes `degraded` with `exceededBudget: 'wave'`, and the write throws `Settlement budget exceeded at <path>`. The `details.participants` of the error lists the rules and conditions that changed in the last wave, which is where to look for the cycle.

Write a list in one return. A handler in a row that adds the next row, one per wave, can fail after 1,024 waves although it would end.

A list or a self-referencing schema that grows without end fails with `exceededBudget: 'structure'`, at 1,000,000 visible fields or 512 levels. A definition that contains itself more than once doubles with every level and stops earlier, once one input has made more than 500,000 fields and conditions that no data supplied, even if it would end by itself later.

A handler that opens a nullable object which refers to itself fails the same way, although the value ends in `null`: with `node: { type: ['object', 'null'], properties: { v, next: { $ref: node } } }`, a return of `{ '/x': { v: 1, next: null } }` over `x: null`, or of `{ '/rows': [null] }` over an empty list of nodes. The fields below a `null` that a rule gives show for one step, and there the recursion has no end. The input is discarded. Refer to the node through a list (`children: { type: 'array', items: { $ref: node } }`), let the caller write the value with `setValue`, or give the reference a condition on a field beside it (`next: { $ref: node, controls: { active: '../v === 1' } }`); all three settle. A condition on a field outside the node, such as `/on === 1`, does not help while it holds.

Design chains as DAGs.
