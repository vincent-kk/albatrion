---
"@canard/schema-form": major
---

Breaking change: 1.0.0 replaces the 0.x form engine and regroups the library's schema keys under `presentation`, `controls` and `options`. The 0.x spellings have no compatibility aliases, and the form neither reads nor warns about an old top-level key, so a schema that is not migrated silently loses that setting.

Fields and rows whose kind comes from `properties`, `items`, `prefixItems`, `enum`, or `const` without an applicable `type` keep `null`. Validation reports any `enum` or `const` violation. Child defaults leave that value intact. To fill a child default when the parent receives `null`, replace `{ properties: { x: { type: 'number', default: 9 } } }` with `{ type: 'object', properties: { x: { type: 'number', default: 9 } } }`.
These inferred fields have `isNullable: true`, so an input whose `FieldInputTestObject` requires `nullable: false` no longer matches them.

`node.isNullable`, and with it the `nullable` prop and hint of an input, says whether the field takes `null` now. While a type that applies excludes `null`, also one under a condition, it is false, and it is true again when that type no longer applies. For `{ type: ['number', 'null'], allOf: [{ type: 'number', controls: { active: '../strict' } }] }` it is false while `strict` is on. An input that offers `null` no longer offers one that the form refuses, and a `test` on `nullable` can choose another input while the condition holds. To ask what a declaration allows at all, read the schema you wrote.

Controls on a fragment apply to the field that contains the fragment, in every kind of fragment. For example, `controls: { readOnly: true }` on an object fragment sets the object's own lock, and its children stay editable. In 0.x only an `allOf` entry did so: `readOnly` on a conditional `oneOf` branch had no effect, so check such branches when you migrate. To lock its child `x`, move the control to `properties.x.controls`. To lock each row, put it in the fragment's `items.controls`. The fragment's `active` still selects the fragment. Its `controls.default: 8` wins over its own `default: 6` and the field's default of 5. Use `derived: ''` to turn the field's formula off. A fragment takes every key a field takes, so a condition can change the handler of a field: `{ type: 'number', allOf: [{ controls: { active: '../mode === 1', inject: (value) => ({ '../total': value }) } }] }`.

An expression reads a relative path from the field that has the control. Add one `../` when you move a control from a fragment to a child:

```js
// Computes the object that contains the fragment
{ type: 'object', allOf: [{ properties: { x: { type: 'number' } }, controls: { derived: './source' } }] }

// Computes its child x
{ type: 'object', allOf: [{ properties: { x: { type: 'number', controls: { derived: '../source' } } } }] }
```

Move each key to its group:

| 0.x key | 1.0.0 location |
| --- | --- |
| `formType` | `presentation.inputType` |
| `FormTypeInput` | `presentation.FieldInput` |
| `FormTypeInputProps` | `presentation.FieldInputProps` |
| `FormTypeRendererProps` | `presentation.FieldRendererProps` |
| `errorMessages` | `presentation.errorMessages` |
| `computed.active`, `&active` | `controls.active` |
| `computed.visible`, `&visible` | `controls.visible` |
| `computed.readOnly`, `&readOnly` | `controls.readOnly` |
| `computed.disabled`, `&disabled` | `controls.disabled` |
| `computed.derived`, `&derived` | `controls.derived` |
| `computed.watch`, `&watch` | `controls.watch` (an array of paths) |
| `computed.pristine`, `&pristine` | `controls.resetInteraction` |
| `computed.if`, `&if` | `controls.active` on the branch |
| `injectTo` | `controls.inject` |
| `terminal` | `options.terminal` |
| `propertyKeys` | `options.propertyOrder` |
| `virtual`, `type: 'virtual'` | `options.virtual: { <name>: { fields: [...] } }` |

The handler type of `injectTo` is renamed with its key: import `InjectHandler` instead of `InjectToHandler`.

`options.propertyOrder` orders only the keys of the submitted value. In 0.x `propertyKeys` also set the order in which the fields render; `options.propertyOrder` does not change the on-screen order.

Before:

```ts
const schema = {
  type: 'string',
  formType: 'textarea',
  computed: { visible: '../showNote === true' },
};
```

After:

```ts
const schema = {
  type: 'string',
  presentation: { inputType: 'textarea' },
  controls: { visible: '../showNote === true' },
};
```

Migrate schema configuration first, component and type imports next, and node state and validation-issue handling last. The [migration guide](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/migration-from-0x) maps the renamed schema keys, components, types, hooks and node state flags, and lists the behavior to re-check after conversion; the entry on renamed and removed field node members lists the other node members. The other entries of this release that begin with "Breaking change" each describe one of those changes with its own migration.

A failing `if` guard at Form mount throws an error with code `FormErrorCode.GuardFailed` in both development and production builds. The Form reports the failure through `onError`, delivers the error to the host, and remains degraded. If your condition uses custom AJV keywords, register them on the instance before the Form mounts so the guard can compile.

When you reuse a field with `$ref`, a single-valued setting beside the reference takes precedence over the same setting on its target, regardless of key order. This also holds when the target's `prefixItems` and the local `items` apply to the same position. You can override a default, `controls.inject`, `options.omitEmpty`, `options.omitTrailingEmpty`, or `controls.derived` independently at each use. An `undefined` setting inherits the target's value. Set `derived: ''` to turn off a formula. Switching from a blank formula to another formula runs the new one even when the field already holds a value. Both declarations still contribute their `required` names, visibility conditions and locks. `node.jsonSchema` shows the setting that applies, and its `$ref` leads to the definition that setting comes from: with `{ $ref: '#/$defs/list', items: { $ref: '#/$defs/A' } }` over a list of `B`, a row shows the title and the `$ref` of `A`. With `properties` beside the reference it lists the fields of both: if `D` declares `x`, a field `{ $ref: '#/$defs/D', properties: { q: { type: 'number' } } }` shows `x` and `q`, where it showed `x` alone.

Properties beside a `$ref` add fields to its target. The target's fields come first, in the target's own order, and the added fields follow, both on the screen and in the keys of the form value. With `a` and `b` in the target and `c` beside the reference, the form shows `a`, `b`, `c`. A field declared in both places stays where the target has it, and names that look like whole numbers, such as `1`, still come before all others, as in every JavaScript object.

The form combines `presentation` one key at a time. A field with `presentation: { required: true }` beside a `$ref` keeps its target's `inputType`. For the same key, a setting beside the reference takes precedence over the target, an applied fragment takes precedence over the field, and later fragments win at the same rank. A key set to `undefined` inherits its value. When a fragment stops applying, its own keys disappear and earlier settings return. The form takes each `style`, `FieldInputProps` or `errorMessages` object as a whole. When overriding one of these objects, include every property you still need.

A field that only a `oneOf` branch without a condition or a tag declares now shows, where 0.x left it out. It takes the settings of that branch while no other declaration brings it, whether the branch writes them in place, through a `$ref` or through an `allOf`; the same holds for `anyOf`. A branch declares only the children that its own type allows, so `properties` in a `{ type: 'null' }` branch make no field, and a value given under such a name stays in the object. Once `properties` or a second such branch declares the field too, the settings of these branches do not count and their `controls.inject` handlers do not run. Their types still do: a value has to suit every declaration that applies. 0.x ran the handler of the first branch. A literal `active: true` counts as no condition, so a branch that `&if: true` switched on gives its settings only while nothing else declares the field. Two declarations of one field that always apply also have to agree on its type, with the literal as without it: `allOf: [{ controls: { active: true }, properties: { p: { type: 'number' } } }]` beside `anyOf: [{ properties: { p: { type: ['number', 'string'] } } }]` is refused when the form opens, with `FormErrorCode.SharedNodeKindConflict`. State the same type in both, or give one of them a condition. Move a setting that must always hold into `properties` or an `allOf` entry, or give each branch a condition:

```ts
// Before: the handler of the first branch ran
const before = {
  type: 'object',
  oneOf: [
    { properties: { price: { type: 'number', injectTo: writeTotal } } },
    { properties: { price: { type: 'number' }, tax: { type: 'number' } } },
  ],
};

// After
const after = {
  type: 'object',
  properties: { price: { type: 'number', controls: { inject: writeTotal } } },
  oneOf: [{ properties: { tax: { type: 'number' } } }],
};
```

An array can reuse an ancestor schema with a bare reference such as `items: { $ref: "#" }`. Compilation ends even when the reference has no other settings.

Relative paths that climb past the form root have no value. Formulas, conditions, flags and `controls.watch` use the actual depth of each field, including each occurrence in a recursive form. An injection handler skips a write above the root and keeps its other writes. Use an absolute path when the root is the intended starting point.

Recursive arrays can use the same `$ref` for a tuple position and the remaining items. Loading or writing nested rows respects each array’s own prefix length.

An unconditional `allOf` inside a recursive object definition contributes fields and defaults at each use. A fragment on a single use applies only at the addresses it names.

Breaking change: `node.jsonSchema.items` and `prefixItems` of a list hold the merged settings of a new row, where they held the last declaration as it was written. `items: { $ref: '#/$defs/Color' }` shows the `type` and `enum` of `Color`, so inputs that choose from `items.enum` take such a list, and two `allOf` pieces that each describe the rows both count. A piece under a condition outside the row, such as `active: '/mode === 1'`, appears and disappears with it, and the list receives `FieldNodeEventType.UpdateJsonSchema`; at a tuple place that has a row, the row receives it instead. A piece that depends on the row's own value is left out until the row exists. Where a definition comes back to itself inside a row, the rows and fields below are shown as they are written; when several declarations describe the same one differently, they stand in `allOf`, and the one whose `title` and `default` a new row takes comes last. Read what depends on the row from the row, and a schema as you wrote it from the schema you passed to the form:

```typescript
// before: the reference as it is written
const { items } = listNode.jsonSchema; // { $ref: '#/$defs/Color' }
// after: what every new row shows
const { items } = listNode.jsonSchema; // { $ref: '#/$defs/Color', type: 'string', enum: [...] }
const first = listNode.find('./0')?.jsonSchema; // what this row shows
```

Breaking change: `node.jsonSchema.properties` of an object holds what each child shows, where it held the fields of one declaration as they were written. Each entry is the `jsonSchema` of the child itself, so a field that a `$ref`, another `allOf` piece or an open condition brings is there with its title and limits, and a field that a condition closed has no entry. A tuple shows its rows in `prefixItems` in the same way. `FieldNodeEventType.UpdateJsonSchema` tells that the settings of the node itself changed: a change of a child sends it at the child and not at the parents, and the payload of an object has no `properties`. The three schemas in the context of a `controls.inject` handler hold the children in the same way, as they are when the handler runs; read `properties` before the handler returns. Subscribe to the child where you draw its settings from the parent, and read the schema you passed to the form where you need every declared field:

```typescript
// before: every declared field as it is written, and an event of the parent
Object.keys(objectNode.jsonSchema.properties);
// after: the fields that are there
Object.keys(objectNode.jsonSchema.properties);
Object.keys(formSchema.properties); // every declared field, from your own schema
const unsubscribe = objectNode.find('./price')?.subscribe(({ type }) => {
  if (type & FieldNodeEventType.UpdateJsonSchema) redrawPrice();
});
```

Where conditions or branches narrow the types of a field, the `type` of its `node.jsonSchema` lists what is left, also a single type: a number that a condition narrows to an integer shows `type: ['integer']`. Code that reads this `type` has to take a name and a list.

When several fragments of a field bring the same definition, the `allOf` of its `node.jsonSchema` lists each fragment of that definition once, at the place of the last fragment that applies. It says the same as a list with repeated entries. The same holds for the rows of a list and for the levels of a recursive definition.

```js
// $defs: { Named: { title: 'Name', allOf: [{ required: ['first'] }] } }
// person: { type: 'object', allOf: [{ $ref: '#/$defs/Named' }, { title: 'Owner' }, { $ref: '#/$defs/Named' }] }
personNode.jsonSchema.allOf;
// [{ $ref: '#/$defs/Named' }, { title: 'Owner' }, { $ref: '#/$defs/Named' }, { required: ['first'] }]
```

The keys of a `node.jsonSchema` stand in the order in which the declarations that apply write them. A change of their order alone is no change of the schema and sends no `FieldNodeEventType.UpdateJsonSchema`. When several conditions throw in one input, their reports come in the order they would have if every `$ref` were written out.

Breaking change: a definition that comes back to the same field through fragments and references alone is refused with `FormErrorCode.CircularFragment`, also when a condition stands between. `A: { allOf: [{ $ref: '#/$defs/B' }] }` with `B: { allOf: [{ $ref: '#/$defs/A' }] }` opened and dropped the second `A`. Move what the two share into a third definition:

```typescript
// Before
$defs: {
  A: { properties: { a: { type: 'string' } }, allOf: [{ $ref: '#/$defs/B' }] },
  B: { properties: { b: { type: 'string' } }, allOf: [{ $ref: '#/$defs/A' }] },
}
// After
$defs: {
  Shared: { properties: { a: { type: 'string' }, b: { type: 'string' } } },
  A: { $ref: '#/$defs/Shared' },
  B: { $ref: '#/$defs/Shared' },
}
```

Recursion through a property or the `items` of a list stays as it is.

Breaking change: a `$ref` to or through a definition named exactly `%2A`, `%2E`, `%2E%2E` or `%40` is refused with `FormErrorCode.ReservedPropertyName` when the form is built. The form writes the names `*`, `.`, `..` and `@` with these spellings, so it could take such a definition for the one with the short name. A property with such a name is refused in the same way. Rename the definition and every reference to it. In a `$ref` the percent sign of the old name is written `%25`:

```typescript
// Before
properties: { price: { $ref: '#/$defs/%252E' } },
$defs: { '%2E': { type: 'number' } },
// After
properties: { price: { $ref: '#/$defs/price' } },
$defs: { price: { type: 'number' } },
```

The names `*`, `.`, `..` and `@` themselves, other names with a percent sign such as `100%`, and a definition nothing refers to stay allowed.

Conditions work inside a definition that refers to itself, on every level. `next: { $ref: '#/$defs/node', controls: { active: '../open === true' } }` shows one more level for each `open` that turns true, and a fragment or a discriminator branch can bring the reference as well. A form may show 512 levels. Only levels that show count: data below a level whose condition is off stays in the form however deep it is, and a write that would show a field past the limit is discarded.

A field's own `oneOf` and `anyOf` now narrow its `type`, where 0.x ignored them for the value. A value has to suit the `type` and one unconditional branch of each keyword, as in validation. A keyword with a branch that a condition or a tag chooses restricts only by the branches chosen at the moment, so a bare `{ type: 'null' }` beside them can stay. `null` in `{ type: ['string', 'null'], anyOf: [{ type: 'string', minLength: 2 }] }` therefore reads as `undefined`, and so does any value where the `type` and the branches have nothing in common, which also reports `SHARED_NODE_CONFLICT` once, when the conflict arises. Add the missing type to the branches:

```ts
// Before: the field kept null, and validation refused it
const before = { type: ['string', 'null'], anyOf: [{ type: 'string', minLength: 2 }] };

// After
const after = { type: ['string', 'null'], anyOf: [{ type: 'string', minLength: 2 }, { type: 'null' }] };
```

A property may leave its `type` to a fragment, where 0.x refused the schema. In `{ properties: { on: { type: 'boolean' }, p: { title: 'Amount' } }, allOf: [{ controls: { active: './on === true' }, properties: { p: { type: 'number' } } }] }`, `p` shows a value as it came while `on` is false, so `"5"` stays `"5"`, and reads it as the number 5 once `on` is true. The same holds when only a member with a condition of the field's own `allOf`, `oneOf` or `anyOf` states the type, as in `p: { allOf: [{ type: 'number', controls: { active: '../on === true' } }] }`. `properties`, `items` or `prefixItems` make the property an object or an array without a `type`, also in a `oneOf` or `anyOf` branch, as in `p: { anyOf: [{ properties: { x: { type: 'number' } } }] }`. A property that gets rows from `items` or `prefixItems` and named children from `properties` at once, from one declaration or from two, still needs a `type`: `p: { allOf: [{ items: { type: 'number' } }, { properties: { x: { type: 'number' } } }] }` is refused when the form opens, with `FormErrorCode.UnknownJsonSchema`. Two fragments of the parent whose conditions never hold together, such as `./kind === 'list'` and `./kind !== 'list'`, may give one each. A form is refused only where both certainly apply together. With conditions that cannot be compared, such as `./kind === 'list' && ./open === true` beside `./size > 1`, it opens, and while both apply only the children of the one written first have inputs, so state a `type` there as well. An object or an array that any fragment gives goes before the kind that an `enum` or a `const` implies, whichever is written first, so the fields of that fragment show. An object or an array that a `type` which always applies excludes does not count. The field stays that object or array while the fragment does not apply, and then it shows no input for the literal: with `p: { enum: [5, 6], allOf: [{ properties: { x: { type: 'number' } }, controls: { active: '../on === true' } }] }`, `p` at 5 and `on` false, the value stays 5 and the user cannot edit it. Give the literal and the object a property each when both need an input. When another fragment with a condition states a type such as `'string'` beside it, the form is refused when it opens, with `FormErrorCode.UnknownJsonSchema`, with the literal as without it.

The time to open a recursive schema follows its size and not the number of ways through it: an expression of 20 kinds, each with a `left` and a `right` side of the same definition, takes about 0.4 seconds. Neither do references that meet again multiply it: a chain of 40 definitions, each of which brings the next one in two `allOf` fragments with a condition of their own, opens in about 0.7 seconds. The time grows faster than the size where every definition brings all later ones, each under a condition: with 20 definitions and 212 references a form opens in about 1 second, with 40 and 822 in about 12. Definitions that meet in ever new combinations are refused when the form opens, once they repeat more than 30,000 declarations, with `FormErrorCode.BudgetExceeded`, `details.phase: 'compile'` and the `schemaPath` that repeats most. Fourteen definitions in a ring meet the limit when each has a field of its own kind that a condition extends by the next one, and a field of the next kind that a condition extends by the one after it; thirteen do not. The length of a schema does not count: 2,000 lists that are written once each open.

Formulas can read undeclared keys of a recursive object. Each occurrence reads the key from its actual parent, including after an overwrite.

```ts
// This path climbs past the root, so it has no value and the field stays hidden.
const shown = { type: 'number', default: 7, controls: { active: '../../a === 1' } };

// Name a from the root to show 7 when a is 1.
const shownFromRoot = { type: 'number', default: 7, controls: { active: '/a === 1' } };
```

A `controls.watch` list beside a reference replaces the target's entire list. Only the selected list feeds `node.watchValues`, change notifications and the formula's extra dependencies. An inactive fragment's watch no longer causes a formula to overwrite a manual edit. Switching only the watch list preserves a manual edit. A newly watched path triggers the formula when its value next changes. Use `watch: []` to clear inherited watches. To keep a target's `/price` watch while adding `/tax`, include both paths at the use.

```ts
// Before
const total = { $ref: '#/$defs/total', controls: { watch: ['/tax'] } };

// After
const totalWithBothWatches = {
  $ref: '#/$defs/total',
  controls: { watch: ['/price', '/tax'] },
};
```

A `controls.visible`, `controls.readOnly` or `controls.disabled` expression is called only when a value or context it reads changes, when the field that hosts it takes a new lifetime, or after it threw; keep it a pure function of what it reads, because a closure, a clock or a counter it reaches is not read again on an unrelated change. While its field is inactive the expression does not run: `readOnly: '(../user).role === "guest"'` on a field that `active` hides no longer fails the form when `user` is missing. It runs, and an error is reported, when the field appears.

A `visible`, `readOnly` or `disabled` expression that throws while the form loads no longer stops the form. The form opens, the flag reads as if the field did not state it, and `onError` receives `EXPRESSION_THREW` with origin `load`. Without `onError`, a development build prints the error and a production build stays silent about it, so pass `onError` to hear of it. After the load, `setValue` applies the value and throws as before; the flag then no longer keeps the value it had before the failure. An `active` or `derived` expression that throws still fails the load.

An expression may change a list or an object it reads, as `(../items).sort()` does. It works on a copy of its own, so the form, other expressions and `controls.inject` handlers keep what they had. The `context` object, a `Date` and a class instance are passed as they are.

Breaking change: a `controls.inject` handler that writes to a list position that does not exist now fails with `FormErrorCode.InjectTargetMissing`; 0.x ignored the entry without a word. `setValue` throws the error after the input was applied; at the mount the form still appears, `onError` receives the error once and the browser reports it as uncaught. Only that value is dropped: the input and the other entries of the same return stay, and objects or lists on the way to the position are created empty. A name at a list, a name below a field that takes neither an object nor a list, such as `/count/note` below a number, a step below a virtual group and an operator such as `@` fail the same way; for these nothing is created on the way. Give the whole list; a later entry of the same return can write into its rows. At the mount a loaded list keeps its rows and its length, whatever the handler returns.

Before, with one row in `rows`:

```ts
injectTo: (name) => ({ '/rows/1/name': name }), // ignored
```

After:

```ts
controls: {
  // The handler also runs at the mount, when the source can be empty.
  inject: (name) =>
    name === undefined
      ? {}
      : { '/rows': [{ name: 'first' }, {}], '/rows/1/name': name },
},
```

A handler that writes to a name the schema does not declare now keeps the value as an extra key of the parent object, as the initial data does, where 0.x ignored it. Return only names you want in the submitted value.

A `controls.inject` handler that opens a nullable object which refers to itself fails with `FormErrorCode.BudgetExceeded`, also when the value ends in `null`: `{ '/x': { v: 1, next: null } }`, where `next` is declared like `x`. The input is discarded. Refer to the object through a list, write the value with `setValue`, or give the reference a condition on a field beside it, such as `active: '../v === 1'`; all three settle.

`node.inactiveValues` lists what hidden fields keep in the order of the schema layout. Where conditions give one field an object type and an array type, it can keep the fields of the one and the rows of the other. The type that is declared first then comes first, so an object declared before an array lists `/shape/width` before `/shape/0`.

What belongs to a row follows it when the list changes. After an insertion or a removal, a validation issue stays with the field it was reported for, and the issue of a field that disappears in the same step goes with it. A node you keep after it left the form tells the `defaultValue` it had: this holds for the virtual group of a removed row and for a field that `resetSubtree` hides.

`node.setExternalErrors([])` and `node.clearExternalErrors()` take from `getErrors()` only the errors that node holds. An error keeps the `dataPath` you gave it, so after a row moved, clearing the field that now has this address leaves the error of the moved row. An error object that several fields hold is listed once and stays until the last of them lets it go. The `errors` prop gives one object to the form and to its field, so typing into the field clears its server error from `getErrors()` too. For an error that the form keeps after the field is cleared, pass the form an object of its own.

A field reports `FieldNodeEventType.UpdateControlledProperties` whenever a watched value changes, also when the declaration with `controls.watch` states another `type` than the one the field takes its kind from, as in an `allOf` with `{ type: 'number' }` and `{ type: ['number', 'string'], controls: { watch: ['/rate'] } }`.
