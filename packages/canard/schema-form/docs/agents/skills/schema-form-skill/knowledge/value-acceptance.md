# Field Readings and Appearance Defaults

## Read the selected type

Use `node.value` for what a field reads and `node.source` to inspect what it holds. A field reads a value of any selected type as given. When the source matches none of the selected types, it reads a finite number or boolean as text if it accepts strings. The text reading comes first: where `string` is selected, such a number or boolean is read as text and is never converted to a number or a boolean. A numeric or integer field reads numeric text and booleans, with `true` reading as 1 and `false` as 0. A boolean field reads the strings `'true'` and `'false'` and the numbers 1, 0 and -0; it does not read the text `'1'` or `'0'`. Text typed as `1` in the default union input is stored as `'1'`, so a field narrowed to `boolean` alone does not read it. The order of selected types has no effect, and these conversions leave the stored value intact. An `integer` field reads finite fractions and the validator can still report a `type` issue. Other constraints such as `enum`, `minimum`, and `required` belong to the validator.

Typing `2` in the default union textbox stores `'2'` in `node.source`. When the selected types accept only numbers, the field and Form `onChange` read the number 2. When another field changes the selected types to include strings, the same source reads as `'2'`. See [the default union input](field-input.md#custom-input-contract).

An unread scalar is absent from the published object. While a field holds an unread source, its input receives `misfit: true` and `value: undefined` for a terminal field or the composed `value` for a branch field. Unread sources include `null` at a non-nullable object or array. The stored value can become readable again if a condition widens the same field's types. An effective write of an accepted value replaces the unread source and clears `node.isMisfit`. See [empty array items](arrays-and-scale.md#array-output-filters-omittrailingempty--omitempty) for the scalar-array null exception, [nullable containers](nullable-branch-nodes.md) for branch composition, and [expressions](expressions.md#path-references-inside-expressions) for condition reads.

## Fill on appearance

A default replaces missing or unread data when the field appears. This includes load or reset, activation after absence, a new array item, and a replacement with a different node type. A field that stays active and keeps its node type gets no new default when cleared or when a condition selects a different default. Use `controls.derived` for a value that follows changing dependencies.

A default that none of the selected types can read, such as `default: 'x'` at a number field, counts as no default. The field does not store it, `node.source` and `node.isMisfit` stay as they were, and it does not appear if the types change later. It is reported as `FormWarningCode.Misfit` with `source: 'fill'` and the type of the default in `received`.

During a load, defaults, formulas and injections preserve the initial data each field can read. A protected array also keeps its supplied extent. A pending default waits for another pending default that affects its eligibility or result. With no cycle between them, the dependent default waits in either declaration order.
