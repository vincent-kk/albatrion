---
"@canard/schema-form": minor
---

Read validation and external errors for values without a defined field through `node.nestedValueErrors`. Each issue keeps its full data path. The default renderers omit this list. A custom renderer can subscribe to `FieldNodeEventType.UpdateNestedValueError` to display it.

An AJV `false schema` issue now appears in `errors` on the live field at the rejected value's path, on a terminal node editing the enclosing value, or on the immediate branch when the child is absent. Deeper issues in undefined values use `nestedValueErrors`. The full validation verdict continues to include issues from the whole schema.
