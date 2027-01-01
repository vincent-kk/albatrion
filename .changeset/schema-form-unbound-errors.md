---
"@canard/schema-form": minor
---

Read unbound validation and external errors on the nearest node through `node.unboundErrors`. An unbound issue belongs to no field. Each issue keeps its full data path. The default renderers omit this list. A custom renderer can subscribe to `FieldNodeEventType.UpdateUnboundError` to display it.

An AJV `false schema` issue now appears in `errors` on the live field at the rejected value's path, on a terminal node editing the enclosing value, or on the immediate branch when the child is absent. Deeper issues in undefined values use `unboundErrors`. The full validation verdict continues to include issues from the whole schema.

An external error supplied to `Form` whose path lies below a terminal node now appears in that terminal node's own `errors`.
When the `errors` prop changes, `Form` replaces the list of every field that received an error from the previous list, including terminal fields, and replacing the list of a terminal field with `setExternalErrors` also removes the errors it had received for values below it from the form-wide list.
After an array insert moves a field, updating the `errors` prop removes any stale wildcard-path error from the moved field.
