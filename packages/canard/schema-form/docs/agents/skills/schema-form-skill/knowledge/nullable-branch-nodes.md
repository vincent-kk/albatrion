# Nullable Objects and Arrays

A branch can own children when its selected type and value allow them. A field without a written `type` accepts `null` when the engine infers its kind from structure or literals. Its `isNullable` is true even though the input schema has no added `nullable` key. `node.isNullable` and an input's `nullable` follow every type that applies now: beside `type: ['number', 'null']`, a piece with `type: 'number'` under a condition makes both false while the condition holds, and they are true again after it. For a written type, use `type: ['object', 'null']`, `type: ['array', 'null']` or `nullable: true` when `null` is part of the data.

## Read the container

| Source | Branch reading | Children |
| --- | --- | --- |
| Accepted `null` | `null` | Absent |
| Plain object or array of the selected kind | Container composed from its children | Admitted by the schema |
| Any other accepted value: an object that is not plain, such as a `Date`, or a text while no applied declaration states a `type` | The value itself | Absent |
| Absent or unread source | `undefined` until a child contributes a value, then the container composed from its children | Admitted by the schema |

`omitEmpty` can omit an empty container from its parent. Set `omitEmpty: false` when the saved output must distinguish an empty container from an omitted property. A custom input of a branch receives `undefined` while the branch has no value, and a nullable one receives `null` when it reads `null`, so handle both before calling `value.map(…)` or `Object.keys(value)`. See [field readings](value-acceptance.md) for misfit and [empty array items](arrays-and-scale.md) for array positions.

## Create or clear the container

- Write the object or array to the node to create it. An effective write to a declared descendant can also create it and admit its children. Those children can take [appearance defaults](value-acceptance.md#fill-on-appearance).
- A load protects accepted `null`, including from an injection that targets a declared child. Outside a protected load, an effective `inject` write to that child can create the container.
- `push(value)` or `insert(0, value)` on a nullable array holding `null` can create the initial item.
- Use `undefined` to clear. Use `null` as data only where the selected type accepts it.

## Nullable composition

For a nullable `oneOf`, include one null branch and declare `type: 'object'` on the object branches so the validator can match exactly one branch for `null`. A `{ type: 'null' }` branch without a condition also lets the field take `null` beside the object branches; without it, branches that all state `type: 'object'` refuse `null`. A `controls.active` on the null branch counts as on any other branch: while it holds, the field takes only `null`. `properties` on a `null` branch create no fields. See [conditional branches](expressions.md#conditional-branches-oneof--anyof--allof).

A path inside a terminal editor has no field node. A live field with a rejected source still has a node and can report misfit. Recheck the strategy on a held node after a gate-changing write.
