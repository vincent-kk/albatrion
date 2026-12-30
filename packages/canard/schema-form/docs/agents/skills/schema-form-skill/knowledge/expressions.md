# Expressions

One expression language drives every dynamic schema behavior. The same syntax — JavaScript-like expressions over JSONPointer references — is applied through the keys of the schema's `controls` object that take expressions: `active`, `visible`, `readOnly`, `disabled`, `derived`, `unsetValue`, `resetInteraction` (boolean or expression). The other keys are not expressions: `default` is a literal, `watch` an array of paths, `fields` an array of `{ targets, controls }`, `inject` a function, `discriminator` a property name. Reserved values receive shallow load-time checks; see the [reserved-key types](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/schema-reference#authoring-groups). The key list is closed and there are no aliases: an unknown key makes the blueprint build throw a schema error recognized by `isJSONSchemaError` (`UNKNOWN_GROUP_KEY`).

```typescript
conditionalField: {
  type: 'string',
  controls: { visible: '../toggle === true' },
}
```

## Path References Inside Expressions

Conditions, formulas and watches read the published output, and an [`if`](#if--then--else) reads the same. An omitted path and an array position without a value both read as `undefined`; the position still counts in the array's length.

The path does not need a field. An expression, a `watch` path and the `rootValue` of an `inject` handler also see a key the schema does not declare and a value written under the name of a field that is hidden or belongs to a branch that does not apply. Such a value is read as it was written: no field converts it, so `'1'` stays text. A `derived` expression runs again when the value changes. The value a hidden field keeps for its return is not part of the published output, and no expression reads it.

| Reference   | Meaning                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| `../field`  | Sibling (relative to the current node's parent)                                                              |
| `./field`   | Child of the current node — and inside a `oneOf`/`anyOf` branch, relative to the object that owns the branch |
| `/abs/path` | Absolute from the form root                                                                                  |
| `@.field`   | External data from the `context` prop                                                                        |

Only whitespace and a parenthesis always end a path; most other characters written directly after it are read as part of it. `../count>5` reads a property named `count>5`, `../items.length` one named `items.length` and `../list[0]` one named `list[0]`, so each yields `undefined` without an error. Put a space after the path (`../count > 5`), or parenthesize it before a property access, an index or a call. An array item is also a path of its own: `../items/1`.

```ts
count: { type: 'number', controls: { derived: '(../items)?.length ?? 0' } },
first: { type: 'string', controls: { derived: '(../items)[0]' } },
second: { type: 'string', controls: { derived: '../items/1' } },
limit: { type: 'number', controls: { derived: '(../limits)[(../tier)]' } },
highest: { type: 'number', controls: { derived: 'Math.max(../a , ../b)' } },
half: { type: 'number', controls: { derived: '(../a) / 2' } },
```

A comma written directly after a path is read as part of it: `Math.max(../a, ../b)` reads `../a,` as the path and the schema fails to compile, while `Math.max(../a,../b)` reads the single path `../a,../b` and yields `NaN` without an error. A slash written directly after a closing parenthesis and before a name or a number starts an absolute path: `(../a)/2` reads `/2` as a path and the schema fails to compile. Leave a space on both sides of a comma or a division slash (`Math.max(../a , ../b)`, `(../a) / 2`), or parenthesize both operands (`Math.max((../a), (../b))`).

Text inside a string literal is never a path: `../unit === "km /h"` compares with the text `km /h`, and `"a @ b"` stays text. Inside a template literal only the `${…}` placeholders are code, so `` `${../first} ${../last}` `` reads both fields. Comments (`// …`, `/* … */`) and regular expression literals are not code either, so `/km\/h/.test(../speed)` reads only `../speed`. A regular expression literal that also reads as an absolute path is read as the path: `/a/g` is the path `/a/g`, and `/foo/.test(../name)` reads the path `/foo/.test` and fails when evaluated. Write such patterns as `new RegExp('foo').test(../name)`. Prefer block comments: a line comment (`// …`) at the end of a boolean control such as `active` fails to compile, and one at the start of a `derived` expression makes it return `undefined`.

Wildcards (`*`) are NOT valid in expressions. The most common expression bug is `/toggle` where `../toggle` was intended — see `troubleshooting.md`.

An expression may change a list or an object it reads, as `(../items).sort()` does. It works on a copy of its own, so the form, other expressions and `inject` handlers keep what they had. The `context` object, a `Date` and a class instance are passed as they are.

## active vs visible

The single most consequential choice in this file:

- `active: false` → the field's **value is removed from form data**.
- `visible: false` → the UI is hidden but the **value is retained**.

| Situation                                                 | Choice    | Reason                                       |
| --------------------------------------------------------- | --------- | -------------------------------------------- |
| Conditional fields (discount rate, payment-method extras) | `active`  | Data must not exist when the condition fails |
| Step-by-step forms                                        | `visible` | Previous step data must survive              |
| Permission-gated fields                                   | `active`  | Data must not exist without permission       |
| Collapsible / preview UI                                  | `visible` | Keep data while hidden                       |

Choosing wrong causes silent data loss (`active` where `visible` was intended) or phantom values in submits (the reverse).

Neither choice lifts a `required`. For a field that is required only while it is active, put the `required` into a `then`: see [what the validator applies](#the-validator-applies-every-fragment).

The `visible`, `readOnly` and `disabled` expressions of an inactive field do not run, whatever makes it inactive: its own `active`, an object or list around it, or a fragment that does not apply. They run when the field becomes active, and an expression that throws is reported then.

These three only present the field, so one that throws while the form loads does not stop the form: the form opens, the flag reads as if it were not stated, and `onError` receives `EXPRESSION_THREW` with origin `load`. A production form without `onError` stays silent about it. After the load, `setValue` applies the value and throws. An `active`, `derived` or `inject` that throws fails the load.

## watch and derived

- `watch` declares extra dependencies as an array of paths: `controls: { watch: ['../items'] }`. Their values reach the input as `watchValues` and join the dependency set of the node's `derived` expression. Parenthesize a path before a property access, as [Path References Inside Expressions](#path-references-inside-expressions) explains: `(../items)?.length > 0`. Empty arrays with omitEmpty emit undefined, so optional chaining is required. While an expression throws, the form is degraded and rejects submission. The expression runs again with every later input, and the first input that ends without a failure makes the form stable again, so a write that supplies the missing value is enough and no reset or load is needed. `watchValues` compares each watched value with `Object.is`, so mutating a watched array or object in place is not detected; write a new reference.
- A `watch` list beside a `$ref` replaces the target's list. Only the winning list supplies extra dependencies. If a fragment changes only the list, the field keeps a manual edit. Newly watched paths start with their current values and trigger the formula on later changes. A change to the selected formula, its arguments or a path that remains watched still runs the formula.
- `derived` recomputes the field when a dependency changes, replacing a manual value. A manual value can persist until recomputation. A load preserves an accepted initial value under the [load rules](value-acceptance.md#fill-on-appearance). For one-time propagation that stays editable, see [inject](inject.md).
- Keep expressions to boolean/arithmetic/comparison. For list reductions, watch the source and compute inside the component:

```typescript
total: { type: 'number', controls: { watch: ['../items'] } },
// FieldInput receives watchValues[0] and computes with useMemo
```

## resetInteraction

`resetInteraction` does not change values — it resets interaction state (`edited`, `touched`). It fires when the expression turns from `false` to `true`, so drive it with a toggle-style condition rather than a constant.

## Evaluation Timing

Expressions are evaluated synchronously while a write settles, so node state (`isActive`, `isVisible`, `isReadOnly`, `isDisabled`, derived values, `watchValues`) is current as soon as `setValue()` returns, on a parent or a leaf alike. Listeners receive `UpdateControlledProperties` when the outermost write finishes; write-triggered validation runs after the frame that renders the edit (see `event-system.md`).

## Context (`@`)

The `context` prop injects external data; expressions reference it with `@`.

```tsx
<Form
  jsonSchema={schema}
  context={{ userRole: 'admin', permissions: { canEdit: true } }}
/>
```

```typescript
controls: {
  visible: '@.userRole === "admin"',
  readOnly: '(@).permissions?.canEdit !== true',
}
```

- `@` is the context object itself (the Form's `context` merged over a FormProvider's, `{}` when neither is set), and what follows it is plain JavaScript. `@.user` reads `undefined` when `user` is missing, but `@.user.plan` throws, so put `?.` after every member that can be missing: `@.user?.plan?.tier`. The parentheses in `(@).a?.b` are optional; only a field path needs them before a property access (`(../items)?.length`). A throw is not a quiet `false`: whether it happens at mount or after a context change, it reports `EXPRESSION_THREW` to `onError` and the form stays mounted but degraded, so submission is rejected until the expression returns again, as described under [watch and derived](#watch-and-derived).
- When `context` changes, dependent controls expressions recompute automatically — no `watch` declaration needed.
- An expression runs again only when the value of a path it names changes, `@` included, or after it threw. A condition also runs again when the field that hosts it, an object above that field or a condition around it turns on again, even with the same values. A context function that reads other state, such as a store or the clock, does not run again when only that state changes: `active: '@.isOpen()'` keeps its last answer until one of these happens. Put the state into `context` and read it there (`active: '@.open === true'`), so a change of it brings a new context.
- `@` path expressions work only inside controls expressions — not in `node.find()` paths and not in `fieldInputMap` keys. (`node.find('@')` returns null and `findNodes('@')` returns an empty array; see `jsonpointer.md`.)

## Conditional Branches: oneOf / anyOf / allOf

Put an unconditional `allOf` in a recursive object definition to supply fields and defaults at every use. To change one level only, put the fragment beside the `$ref` at that level.

To continue a recursive object only while the current level has `v: 1`, give its `next` property `{ $ref: '#/$defs/node', controls: { active: '../v === 1' } }`. Each occurrence reads its own parent. An inactive outer fragment leaves its nested conditions undecided, so neither branch of a nested `if` contributes fields. A missing value or a default of `null` alone cannot stop an unconditional recursion. A caller can end it with an explicit `null` where the field accepts it.

Definitions that refer to themselves and to each other under several conditions can meet in more combinations than a form can hold. Opening such a schema throws `FormErrorCode.BudgetExceeded` with `details.phase: 'compile'` and the `schemaPath` that repeats most. State fewer conditions around the definition, for example one `discriminator` instead of several `active` fragments, or split it. The length of a schema does not count. The same error stops a schema in which fragments and references lead one field to a definition in too many ways: every definition that two fragments refer to doubles the ways of those behind it. Let fewer fragments refer to that definition.

Branch membership is driven by a gate: `controls.active` placed **on the branch object**, not on a property, or `controls.discriminator: '<property>'` on the host with `const`/`enum` tags on that property in each branch (compared with `===` and AND-ed with the branch's `controls.active`). The validator reads neither control; see [what it applies](#the-validator-applies-every-fragment). When several applied declarations of one field state `controls.active`, the field exists only while all of them hold; the `active` of a fragment that is not applied does not count. Without a gate, every branch is on: all branches' fields are present, and only the validator decides which branch matches. A field takes `default`, `options`, hints and the `controls` other than `active` from such a branch only while no other declaration brings the field. Once `properties`, `allOf` or a second branch declares it too, only what a condition, an `if` or a tag chooses inside the branch still counts, and the branch's `inject` does not run. The `type` always counts: a value has to suit every declaration of the field that applies. Put a setting that must always hold into `properties`. A literal `active: true` is no condition: the branch stays one that nothing chooses. To give its settings beside other declarations, a branch states a real condition, or its content moves to an `allOf` entry. Inside a branch, `./x` resolves against the object that owns the branch.

A fragment contributes to the schema of the field that contains it. Its `controls.active` determines when the fragment applies. Its other controls govern that field even when the fragment declares children. For example, `controls: { readOnly: true }` sets the object's own lock, and its children stay editable. To lock its child `x`, write the control in `properties.x.controls`. To lock each row, use `items: { type: 'number', controls: { readOnly: true } }` in the fragment. Within a fragment, `controls.default` wins over `default`. Use `derived: ''` to turn off the field's formula. An expression reads a relative path from the field that has the control, so a control moved from the fragment to a child needs one more `../`: `derived: './source'` on the fragment becomes `derived: '../source'` in `properties.x.controls` or `items.controls`, and `'../source'` becomes `'../../source'`.

An explicit `type` sets the field's types, and the field's own `oneOf` and `anyOf` narrow them. While every branch of a keyword is unconditional, a value has to suit the `type` and one of the branches; a branch without a type takes any value. When the schema gives a condition or a tag to any branch of the keyword, only the branches chosen at the moment restrict the type, and the unconditional ones beside them, such as a bare `{ type: 'null' }`, are there for the validator. `{ type: ['string', 'null'], anyOf: [{ type: 'string' }] }` therefore takes no `null`; add `{ type: 'null' }` to the branches to keep it. Without an explicit `type`, each unconditional `oneOf` or `anyOf` alternative must supply a type, directly or through nested alternatives. Without those alternatives, a nested field gets the object type from `properties` or the array type from `items` or `prefixItems`. If none of those keywords decides the type, `const` or `enum` can supply one primitive type with optional `null`. Such a type picks the input and converts no value: beside `enum: [5, 6]` a stored `"5"` stays the string `"5"`, and validation reports it. State `type: 'number'` to read it as 5. A field that is an object by its `properties` or a list by its `items` also shows a string, a number or the other container whole, without its child fields; state `type: 'object'` or `type: 'array'` to refuse them. A mixed or empty `enum` requires an explicit `type` such as `type: ['number', 'string']` when the field has no other type evidence.

A field without a type of its own can leave it to declarations that a condition chooses: members of its own `allOf`, `oneOf` or `anyOf`, or fragments of its object. The types of all these declarations decide the input. The value is read under the types of those that apply now. While none applies, it is read as it came, without misfit:

```ts
const lateTypeSchema = {
  type: 'object',
  properties: { on: { type: 'boolean' }, p: { title: 'Amount' } },
  if: { properties: { on: { const: true } }, required: ['on'] },
  then: { properties: { p: { type: 'number' } } },
};
// "5" shows as the string "5" while `on` is false, and reads 5 once `on` is true.
```

The validator accepts both readings, because it decides the `if` as well. With `controls.active` on the declaration instead, the form reads the same, but validation reports the `"5"`: [the validator applies every fragment](#the-validator-applies-every-fragment).

Write `type` on the field itself to read the value as a number at all times. Form construction throws `UNKNOWN_JSON_SCHEMA` when no declaration of the field has a type, with or without a condition. A literal `active: true` is no condition, so a declaration that states it counts as one without it.

- A field with a `type` list keeps its identity, accepts the whole list without selected fragments and intersects it with selected types, while an [unread scalar](value-acceptance.md#read-the-selected-type) stays stored, reads as `undefined` with misfit and becomes readable again when the selected types allow it.
- When the applied declarations of one field have no type in common, for example one says `object` and another `array`, the field reads `undefined` with misfit, shows no children and is reported as `SHARED_NODE_CONFLICT`. It is reported once, when the conflict arises: the inputs after it do not throw again while it lasts, and it is reported anew after it was resolved. The order of the declarations has no effect. The stored value stays and is read again when the conflict ends; write `undefined` to the field to clear it.
- A property in conditional parent fragments leaves no field or value key without a selected declaration, and a field that appears starts without errors and interaction state. For its initial value, see [Fill on appearance](value-acceptance.md#fill-on-appearance). A field that stays while its type changes, or whose row passes the end of `prefixItems`, is the same field with a new node: its stored value, errors and state go on, and a node reference or subscription taken before does not. Find the node again after such an input.

```typescript
const schema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['A', 'B'], default: 'A' },
  },
  controls: { discriminator: 'type' },
  oneOf: [
    { properties: { type: { const: 'A' }, fieldA: { type: 'string' } } },
    { properties: { type: { const: 'B' }, fieldB: { type: 'number' } } },
  ],
} satisfies JSONSchema;
// type='A' → { type: 'A', fieldA: … }   (a switch to A takes fieldB out of the value)
```

Value retention differs per construct — this is the reason to pick one over another:

| Construct | Branch activation                     | Values of inactive branches                                        |
| --------- | ------------------------------------- | ------------------------------------------------------------------ |
| `oneOf`   | Exactly one branch                    | **Removed** from form data                                         |
| `anyOf`   | Any number of branches, independently | Removed only for inactive branches; active branches coexist        |
| `allOf`   | Always applied, no condition          | Merged — `properties` combined, `required` lists merged as a union |

A value that you load or write for a field of a branch that does not apply is no field value: it stays in the form value as an undeclared key and disappears when the branch applies. To hand over a value for the other branch, switch first and write it afterwards.

When the initial data can hold a value for a field that is off, declare the field in `properties` and turn it on with its own `active`. The form then keeps the loaded value out of the form value and shows it when the field turns on:

```typescript
const keepingSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['A', 'B'], default: 'A' },
    fieldB: { type: 'number', controls: { active: "../type === 'B'" } },
  },
} satisfies JSONSchema;
// defaultValue { type: 'A', fieldB: 5 } → { type: 'A' }, and { type: 'B', fieldB: 5 } after a switch to B
```

A write that brings an object where the form had none works like loaded data: writing `{ address: { country: 'KR', state: 'CA' } }` to a form without an `address` keeps `state` for a field that is off, and shows it when the field turns on. In an object the form already has, a value written under the name while the field is off is an undeclared key.

- Branches nest: a `oneOf` branch may contain its own `oneOf`.
- `allOf` + `anyOf`/`oneOf` compose on the same object (common shape: `allOf` for always-on fields, branches for conditional ones).

### The validator applies every fragment

`controls.active` decides what the form shows and reads. No validator reads it: validation applies every fragment to the form value as JSON Schema does, also the fragments that the form has turned off.

- Every `allOf` entry has to hold. If one entry gives a field the type `string` and another gives it `number`, no value of that field is valid, whichever entry applies in the form. A `required` in an entry that does not apply is reported too.
- `oneOf` needs exactly one matching branch and `anyOf` at least one. The validator finds them by the value alone, so the branch that matches can be another one than the form shows. Two `oneOf` branches that each only add an optional field both match, and validation reports `oneOf`.
- A `required` beside `properties` holds whatever the form shows. With `required: ['x']` on the object and `controls: { active: '../on === true' }` on `x`, validation reports `required` for `x` while `on` is false. Leave `x` in `properties` and move its name into a `then` with the same condition: `if: { properties: { on: { const: true } }, required: ['on'] }, then: { required: ['x'] }`.

`controls.active` alone is enough for a fragment that the value satisfies also while it is off, such as an `allOf` entry that adds an optional field or a lock. In every other case, state the condition in a form that the validator reads as well:

- **`oneOf` with `controls.discriminator`**, when one key chooses the branch. The validator reads the `const` or `enum` tags, so only the chosen branch can match. Without a value for the key, several branches can match; give it a default.
- **`if` and `then`**, for any other condition on values of the form. An `if` sees only the object it stands in, so put it on an object that contains both the values it tests and the fields it governs. It cannot read `context`, and neither can a tag. When `@` chooses between types that exclude each other in two `allOf` entries, validation reports `type` for every value of the field. Copy the condition into a field, such as `pro: { type: 'boolean', controls: { derived: '@.pro === true', visible: false } }`, and test that field in the `if`; the copy is part of the form value.

## if / then / else

Standard JSON Schema `if`/`then`/`else` gates fragments: the `then` properties belong to the shape only while the `if` guard passes, and the `else` properties only while it fails. The guard is evaluated synchronously through the validator's guard entry point; with no validator selected (no `validatorFactory` on the Form or a FormProvider, and no validator plugin), both `then` and `else` stay off.

An `if` reads what an expression at the same place reads: also a key the schema does not declare and a value that a `derived` rule gave.

A type that a `then` chooses must not change the answer of its own `if`. Suppose a `then` makes `amount` a number while `amount` is `'2'`. The field then reads the number 2, so the `if` fails, the field reads `'2'` again and the `if` holds again. Such an input never settles: a write is discarded with the error under [Circular References](#circular-references), and a form does not open with such a value. State a condition that also holds for the value the chosen type reads, or choose the type by another field. The same applies to `controls.active`.

```typescript
const amountSchema = {
  type: 'object',
  properties: { amount: { type: ['string', 'number'] } },
  if: { properties: { amount: { enum: ['2', 2] } }, required: ['amount'] },
  then: { properties: { amount: { type: 'number' } } },
} satisfies JSONSchema;
// defaultValue { amount: '2' } → { amount: 2 }
```

## Circular References

Do not create derivation cycles (`a` derived from `b`, `b` derived from `a`). A cycle that keeps producing new values, through `derived`, `inject` or conditions, makes the write throw `Settlement budget exceeded at <path>`; the whole write is discarded and the form keeps the values it had before. See [cycles](inject.md#cycles).

## Discriminator

`controls.discriminator` requires an object or nullable-object host (`type: 'object'`, `['object', 'null']`, or `['null', 'object']`) with `oneOf` or `anyOf`; other host types are TypeScript errors.

TypeScript checks the object-host type; union presence is a runtime condition. A valid key without a union is ignored with `DISCRIMINATOR_IGNORED_FOR_FORM` (`reason: 'union'`); a known non-object runtime host ignores it without reading tags (`reason: 'host'`). Invalid or empty keys still throw `INVALID_CONTROL_SHAPE` first. An untyped union host still reads tags and cannot infer its type from discriminator-gated branches.

`DISCRIMINATOR_MISMATCH` has only `'missing' | 'kind' | 'overlap' | 'empty'`: no branch tags an existing union, different tag kinds without a host-declared tag type, overlapping tags in the same `oneOf` or `anyOf`, or a branch whose `const` and `enum` values have none in common (including `enum: []`). Untagged siblings remain ungated by the discriminator. A host tag type covering several kinds is allowed; each declaration's single key selects its own union independently. Reachable branch-only tags are lifted into an always-mounted child. While no branch matches, that child shows the value it received as it is, without converting it, and its node `type` covers the kinds of every branch's tags.

Unreachable tags outside the host tag type, with or without an explicit tag `type`, warn with `DISCRIMINATOR_BRANCH_UNREACHABLE` (`reason: 'kind'`). The tag is not lifted; when the host owns that child, it is not added to its declarations. The warning and `DISCRIMINATOR_MISMATCH` use details `{ propertyName, reason }`, without values. Ignored-key warnings point to `controls/discriminator` once per declaration; unreachable warnings point to the branch schemaPath. Ignoring the key creates no gates and does not itself disable branchless construction. Host tag `enum` exclusions are not newly checked.

Gates also select the declarations that vote on [container strategy](arrays-and-scale.md#terminal-vs-branch-strategy). Terminal objects still report discriminator mismatch errors. The blueprint omits unreachable warnings for declarations proven to have no child routes and retains ordinary static enum intersection diagnostics. See the [discriminator rules](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/schema-reference#discriminator).
