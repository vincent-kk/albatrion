# Field Readings and Appearance Defaults

## Read the selected type

Use `node.value` for what a field reads and `node.source` to inspect what it holds. A field reads a value accepted by its selected types or the single result of a built-in scalar conversion. For example, a number reads `'3'` as `3`, a boolean reads `'true'` as `true`, and a string reads numbers and booleans as text. A union reads a matching value before trying conversions. These conversions leave the stored value intact. An `integer` field reads finite fractions and the validator can still report a `type` issue. Other constraints such as `enum`, `minimum`, and `required` belong to the validator.

An unread scalar is absent from the published object. While a field holds an unread source, its input receives `misfit: true` and `value: undefined` for a terminal field or the composed `value` for a branch field. Unread sources include `null` at a non-nullable object or array. The stored value can become readable again if a condition widens the same field's types. An effective write of an accepted value replaces the unread source and clears `node.isMisfit`. See [empty array items](arrays-and-scale.md#array-output-filters-omittrailingempty--omitempty) for the scalar-array null exception, [nullable containers](nullable-branch-nodes.md) for branch composition, and [expressions](expressions.md#path-references-inside-expressions) for condition reads.

## Fill on appearance

With automatic writes enabled, a default replaces missing or unread data when the field appears. This includes load or reset, activation after absence, a new array item, and a replacement with a different node type. A field that stays active and keeps its node type gets no new default when cleared or when a condition selects a different default. Use `controls.derived` for a value that follows changing dependencies.

During a load, defaults, formulas and injections preserve the initial data each field can read. A protected array also keeps its supplied extent. A pending default waits for another pending default that affects its eligibility or result. With no cycle between them, the dependent default waits in either declaration order.
