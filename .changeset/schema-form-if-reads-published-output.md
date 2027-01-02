---
"@canard/schema-form": major
---

Breaking change: an `if` that selects a type which changes the value the `if` reads never settles. A form does not open with such a value, and a write of it is discarded and throws `FormErrorCode.BudgetExceeded`, so the form keeps the values it had before. In 0.16.1 `if` and `then` did not select the type of a field, so the form opened.

An `if` now reads what `controls.active` and every other expression read at the same place: the published output of the form. This includes a key the schema does not declare and a value that a `derived` rule gave, whether the `if` names one property or checks the whole field.

In the form below `then` does not accept `null`. The field therefore reads `undefined`, the `if` fails, the field reads `null` again and the `if` holds again:

```ts
// Before (0.16.1): the form opens with { note: null }.
const schema = {
  type: "object",
  properties: { note: { type: ["string", "null"] } },
  if: { properties: { note: { const: null } }, required: ["note"] },
  then: { properties: { note: { type: "string" } } },
};
```

Select the type by another field:

```ts
// After
const schema = {
  type: "object",
  properties: {
    hasNote: { type: "boolean" },
    note: { type: ["string", "null"] },
  },
  if: { properties: { hasNote: { const: true } }, required: ["hasNote"] },
  then: { properties: { note: { type: "string" } } },
};
```

When the selected type reads the same value in another form, let the condition hold for both. A field of `type: ['string', 'number']` that a `then` makes a number reads the text `'2'` as the number 2, so write `{ enum: ['2', 2] }` instead of `{ const: '2' }`.
