---
"@canard/schema-form": major
---

In this breaking change, fields publish only values their selected types can read, and schema defaults can replace unread data when a field appears.

- The same reading feeds `node.value` and a field input's `value`. After output filtering, it feeds `onChange`, `getValue()`, validation, conditions and formulas. An unread scalar is absent. The stored value can come back if the same field's type later widens to accept it. A condition that chooses a field's type and directly references that live field reads its stored value to make that choice.
- A value of an accepted type is read as given. When none of the accepted types matches, a finite number or boolean is read as text wherever text is accepted. A number or integer field reads `true` as 1 and `false` as 0. Numeric text such as `'3'` still reads as 3, and a boolean field reads `'true'`, `'false'`, 1 and 0. A conversion preserves the stored value and leaves misfit off. Conversion has one result regardless of type order. Misfit warning details drop the `'ambiguous'` reason and its `candidates` list. An `integer` field reads finite fractions. Validation still applies the integer constraint and the rest of the schema.
- The default input for a multi-type field stores readable text as typed. Form `onChange` receives the field's reading, including a number or boolean when the conversion rules read the text as one. The input sends no new edit when a condition changes its accepted types. If another field widens a numeric field to allow text and changes the reading from 2 to `'2'`, the input remounts once. If a field reads stored `'1'` as a number and narrows to booleans only, it becomes unread and reports misfit until numbers are accepted again.
- Reset refreshes each live field in its scope. A container input that has drawn child fields stays mounted even while those children are hidden, and each child handles its own refresh. A container that copies its value into state can subscribe to the node or be remounted explicitly.
- A field whose selected declarations state no `type` reads every value as given, without misfit, even when another declaration of the field states a type under a condition that does not hold. An `enum` or a `const` without a `type`, which 0.x refused, picks the input and converts nothing: `{ enum: [5, 6] }` reads `'5'` as the string, and validation reports it. Write `{ type: 'number', enum: [5, 6] }` to read it as 5. A field with only `properties`, `items` or `prefixItems` shows a string, a number or the other container whole, without its child fields, and a path in an expression or a `watch` list reads into that value; write `type: 'object'` or `type: 'array'` to refuse them.
- A mixed-type or empty `enum` or an object or array `const` without `type` can appear alongside another declaration that gives the same field its type. A field with no type evidence still fails to build.
- `node.isMisfit` and the input's `misfit` prop flag an unread stored value. An effective write of an accepted value replaces it and clears the flag. A scalar array item holding `null` at a non-nullable position is the empty-item exception. Read `misfit` at every render because it can change while `value` stays the same.
- An unread object or array source behaves as an empty branch container; as an array item it leaves its position `undefined` until a child supplies a value. Children can appear and take their defaults. Accepted `null` is read as `null` and admits no children.
- Defaults fill absent or unread data when a field first loads, becomes active again, or enters as a new array item. A live clear stays empty. A field that stays active while its type changes is the same field and gets no default. For example, one fragment declares `v` as a string while `on` is 1, and another declares it as `{ type: 'number', default: 7 }` while `on` is 2. When `v` holds `'abc'` and `on` goes from 1 to 2, the form value is `{ on: 2 }`, and `'abc'` is back when `on` returns to 1. If `on` is 0 in between, so that `v` is absent, `v` takes the 7 when `on` becomes 2. A non-nullable scalar item can take its default on `push(null)`, `insert(index, null)`, a whole-array write adding a `null` position, a load or reset, and re-entry after deactivation. A cleared position is `undefined`, saved as `null` in JSON, when it survives output filtering and can fill on reload. A cleared object property saves as an omitted key.
- A default that none of the selected types can read counts as no default. The field does not store it, so `node.source` and `node.isMisfit` stay as they were, and it does not appear if the types change later. It is still reported as `FormWarningCode.Misfit` with `source: 'fill'`.
- During load, defaults, formulas and injections preserve the parts of the input their fields can read. A pending default waits for another pending default that determines its value or whether it applies. In an acyclic dependency between two defaults, putting the dependent field first in the schema does not make it fill first.
- Writing a field's own value back to it changes nothing when neither it nor an active field below it has a misfit, and keeps retained values at inactive array positions. The own value includes an empty string, object or array that the output leaves out, so writing `undefined` clears a string that holds `''`. To clear misfit, write a parent whole without the value or write directly to the live field, for example with `undefined` at a number field holding `'x'` or `[]` at an array field holding `'ab'`. At a field with `misfit`, emit an empty value (`undefined`, `[]` or `{}`) only on a user edit because emitting it clears the stored unread source.

### Migrate code that reads values

Before, code could rely on the wrong-kind loaded value appearing in the output. After, use the application's input data if you need the original text, or inspect the field's misfit state.

```ts
const jsonSchema = {
  type: 'object',
  properties: { qty: { type: 'number' } },
} as const;
const defaultValue = { qty: 'unknown' };
// Before: form.getValue() → { qty: 'unknown' }
// After with the same schema and data: form.getValue() → {}
// form.findNode('/qty')?.isMisfit → true
```

For a non-nullable array item with a default, a loaded `null` now takes the default. Remove the item default if the empty item must stay empty across reload, or declare `null` as a value if it belongs in the data.

```ts
const jsonSchema = {
  type: 'array',
  items: { type: 'string', default: 'pending' },
} as const;
const defaultValue = ['ready', null];
// Before: form.getValue() → ['ready', null]
// After:  form.getValue() → ['ready', 'pending']
```

For integer fields, handle fractional readings and let validation reject them if the application requires integers.

```ts
const jsonSchema = { type: 'integer' } as const;
const defaultValue = '1.5';
// Before, an unconverted spelling: form.getValue() → '1.5'
// After: form.getValue() → 1.5, and validation can report a type issue
```

A default also replaces unread data at a newly appearing object property. Normalize imported data before loading if a different replacement is required.

```ts
const jsonSchema = {
  type: 'object',
  properties: { qty: { type: 'number', default: 2 } },
} as const;
const defaultValue = { qty: 'unknown' };
// Before: form.getValue() → { qty: 'unknown' }
// After:  form.getValue() → { qty: 2 }
```

### Migrate a numeric input that uses a text draft

Before, a custom input might depend on the form echoing its text on every keystroke.

```tsx
function QuantityInput({ inputId, value, onChange }: FieldInputProps) {
  return (
    <input
      id={inputId}
      value={String(value ?? '')}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}
```

Keep the draft in the component. This input uses `defaultValue` to initialize its draft and relies on normal input refreshes for external changes. Emit numbers when the text is complete and `undefined` on explicit clear.

```tsx
import { useState } from 'react';
import type { FieldInputProps } from '@canard/schema-form';

function QuantityInput({
  inputId,
  defaultValue,
  misfit,
  onChange,
}: FieldInputProps<number>) {
  const [text, setText] = useState(() => String(defaultValue ?? ''));
  return (
    <input
      id={inputId}
      inputMode="decimal"
      aria-invalid={misfit || undefined}
      value={text}
      onChange={(event) => {
        const next = event.currentTarget.value;
        setText(next);
        if (next === '') onChange(undefined);
        else if (/^-?\d+(\.\d+)?$/.test(next)) {
          const number = Number(next);
          if (Number.isFinite(number)) onChange(number);
        }
      }}
    />
  );
}
```

The form now refuses input containing a cycle in plain data and reports a development warning, and it warns again when a changed whole value contains non-JSON data.
