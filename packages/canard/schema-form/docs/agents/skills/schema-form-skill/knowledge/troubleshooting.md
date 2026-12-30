# Troubleshooting

Symptom → cause → fix, grouped by subsystem.

## Plugins

**UI renders wrong or plain** — check whether registration happened after mounting or another plugin supplies the same slot. Follow the [registration and conflict rules](https://vincent-kk.github.io/albatrion/docs/canard/schema-form/quick-start#registration-rules).

## fieldInputMap

**My mapped input is not applied** — a pattern key must start with `^`; except for the single-segment `*` wildcard, every other key is compared as text.

- Use a data path such as `/contact/email`, not another library's `contact.email` or `items[0].name` notation; a schema location such as `#/properties/contact` does not mean `/contact`.
- In a `^` pattern, `*` is a regex quantifier; use `[^/]+` for one nonempty segment. Write a backslash twice in a JavaScript string (`'^/users/\\d+$'`).
- `''` or `'#'` selects the root; `'/'` selects an empty-name child.
- An earlier matching key wins. A mapped object or array input must render `ChildFields` or its children disappear ([custom input contract](field-input.md#custom-input-contract)).

`*` consumes exactly one segment. `**` is a literal property name, not a recursive wildcard, and neither throws nor warns:

```typescript
fieldInputMap: {
  '/items/*/name': ItemNameInput,   // ✅
  '/items/**/name': ItemNameInput,  // literal ** name; not recursive
}
```

## Field Inputs

**Clear an unread source** — write directly to the field with `misfit` on. For example, write `undefined` to a number field holding `'x'` or `[]` to an array field holding `'ab'`. Writing a parent's current output back to the parent clears them too, because the output leaves them out; use `SetValueOption.Merge` to keep them.

**An input keeps its old draft after reset or `setValue`** — it declares `controlled: true` but copies the value into state. Remove the declaration, or draw from `value` alone ([field input](field-input.md#skip-remounts-for-a-controlled-input-controlled)).

**A recalculated field loses focus or flickers on every keystroke of another field** — each `derived` or `inject` write remounts its input. If the input draws from `value` alone, declare `controlled: true`.

**A child loses focus or a sibling edit disappears under a custom branch input** — follow the [hybrid parent update pattern and its limits](field-input.md#hybrid-parents-write-child-values-through-the-parent).

## Controls Expressions

**`controls.active` / `controls.visible` not reacting** — the most common cause is path syntax: `/toggle` is an absolute path from the root; a sibling is `../toggle`.

**Expression over a collection, an index or a comparison never true** — `../items.length`, `../list[0]` and `../count>5` each read a property of that literal name: write `(../items)?.length`, `(../list)[0]`, `../count > 5` (see "Path References Inside Expressions" in `expressions.md`). Empty arrays with omitEmpty emit undefined, so optional chaining is required. While an expression throws, the form is degraded and rejects submission; it runs again with every later input, and the first input that ends without a failure makes the form stable again, with no reset or load.

**Schema fails to compile around a function call or a division** — `Math.max(../a, ../b)` reads `../a,` as a path and `(../a)/2` reads `/2` as one: write `Math.max(../a , ../b)` and `(../a) / 2` (see "Path References Inside Expressions" in `expressions.md`).

**`derived` keeps an old value on partial input** — an expression that returns `undefined` or `NaN` asks for no change; guard operands to compute a value instead: `'(../price ?? 0) * (../quantity ?? 1)'`.

**Conditional field disappears after `setValue` on the parent** — a parent-level write settles conditional participation and removes inactive-branch values from the output. Writing a live child directly targets that child; it does not reactivate a missing branch. Check the controlling value and the emitted result instead of treating a child write as a bypass.

## Errors Not Displayed

Errors exist (`getErrors()` shows them) but the UI is silent:

1. Display policy — set `errorVisibility` on `<Form>` (`ErrorVisibility` enum; never a string) or call `formRef.current?.revealErrors()`. See `validation-ux.md`.
2. Decide which component owns the message. An input that needs feedback follows [useFieldErrors](validation-ux.md#read-one-fields-errors); a layout can use Form.ErrorMessage. Do not read error props from the input.

## Composition (oneOf / anyOf)

**A field reads `undefined` once a branch states a `type`** — the types of the branches in effect narrow the field's own `type`. A branch `type` that shares nothing with it leaves no type: the form opens, the field has `misfit`, and `SHARED_NODE_CONFLICT` is reported. Omit the branch `type`, or state one the field's own `type` includes (see [conditional branches](expressions.md#conditional-branches-oneof--anyof--allof)).

**Validation reports a `type`, `required` or `oneOf` of a branch or a field that is off** — `controls.active` turns it off in the form only. State the condition in a form that the validator reads too ([the validator applies every fragment](expressions.md#the-validator-applies-every-fragment)).

**`SHARED_NODE_KIND_CONFLICT`** — an ungated branch (no `controls.active`, not selected by `controls.discriminator`) redeclares a parent property with a `type` outside the parent's, or ungated branches disagree on a property's kind. Narrow the branch `type` to the parent's, drop it, or gate the branch.

**`RESERVED_PROPERTY_NAME`** — a property is named exactly `%2A`, `%2E`, `%2E%2E` or `%40`, or a `$ref` leads to or through a definition with such a name. Those spellings stand for the names `*`, `.`, `..` and `@` in the path of a field, so the two could not be told apart. Rename the property or the definition. The names `*`, `.`, `..` and `@` themselves and other names with a percent sign, such as `100%` or `%2a`, are allowed.

**`CIRCULAR_FRAGMENT`** — a definition comes back to the same field through `$ref`, `allOf`, `oneOf`, `anyOf`, `then` or `else`, whatever conditions stand between, so it would consist of itself: `A: { allOf: [{ $ref: '#/$defs/B' }] }` with `B: { allOf: [{ $ref: '#/$defs/A' }] }`. `details.circle` lists the definitions in the order they bring each other. Move what they share into a definition that refers to none of them. Recursion through a property or through the `items` of a list is allowed.

**`DISCRIMINATOR_MISMATCH`** — an existing object union has no tagged branch (`missing`), branch tags require different kinds without a host-declared tag type (`kind`; a tag of `null` goes with any one kind), tags overlap between the branches of one `oneOf` or `anyOf` (`overlap`), or the `const` and `enum` values of one branch have no value in common (`empty`). Different keys on separate declarations are allowed. A host-declared tag union can cover multiple kinds.

**`DISCRIMINATOR_IGNORED_FOR_FORM` / `DISCRIMINATOR_BRANCH_UNREACHABLE`** — ignored keys have reason `union` (no union on that object declaration) or `host` (known non-object host). Unreachable tags have reason `kind` (outside host tag type) and are not lifted. These warnings and mismatch errors have details `{ propertyName, reason }`, without values. Terminal objects omit unreachable warnings. Ordinary static enum intersection errors still use `EMPTY_ENUM_INTERSECTION`; see [Discriminator](expressions.md#discriminator).

**`IF_ON_NON_OBJECT_HOST`** — symptom: `then` or `else` never reacts to the field's own value, and the warning `SCHEMA_FORM_WARNING.IF_ON_NON_OBJECT_HOST` arrives with details `{ kind }` at `#/…/if`. Cause: the `if` sits on a host whose allowed types do not include object (a string, number, boolean, array or null-only field), so the guard is evaluated against `{}`, not the host value. Fix: move the condition to the enclosing object and test the field through `properties`, or widen the host type to include `object`.

**A nullable object fails validation while `null`** (no warning is printed) — branches without `type` all match `null`, and `oneOf` wants exactly one. Add one `{ type: 'null' }` branch and `type: 'object'` on the object branches, or use `anyOf` (`nullable-branch-nodes.md`).

**Warning `NULL_BRANCH_IGNORED_FOR_FORM`** — a `{ type: 'null' }` branch declares `properties`. A branch gives only the children its own type allows, so these make no field; move them to a branch that takes an object. A `controls.active` on the null branch counts as on any other branch: while it holds, the field takes `null` only.

## Arrays

**Too many items, or too few** — the core neither blocks nor fills: `push()` always appends and `minItems` creates no items. Validation reports both limits; the built-in array input draws empty slots up to `minItems` in the UI only, writing nothing until the user types into one, and hides its add button at `maxItems`. A custom input that must enforce a range disables its own add/remove controls from `node.jsonSchema` and `node.children.length` (`arrays-and-scale.md`).

**Large array is slow** — keep primitives on the terminal strategy, batch mutations through one `setValue`, and consider the live `virtualization` prop ([arrays and scale](./arrays-and-scale.md#render-level-virtualization-built-in)); do not reset the form or change its key to update these options.

## TypeScript

**The ref and defaultValue disagree on value types** — preserve schema literals when using inference, then follow [the FormHandle typing guidance](imperative-and-layout.md) when Form and its ref need the same explicit value type.

## Tests

- Register the validator plugin once in the test setup file, before any render — not per test.
- `formRef.current` is `null` on first render — `await waitFor(() => expect(formRef.current).not.toBeNull())` before driving it.
- Values and controls state settle synchronously inside `setValue()`; write-triggered validation results arrive after the frame that renders the edit and the error DOM after React re-renders, so use testing-library `waitFor` before asserting on errors or rendered output ([validation UX](validation-ux.md)).

## Diagnose operation failures

For `onError` origins, caller rejections, host reports and hidden-form lifetimes, read [validation failures](validation-failures.md).
Do not treat the callback as a current list of invalid fields; use the validation issue list for input correction.
