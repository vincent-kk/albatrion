---
'@canard/schema-form': major
---

This release makes a breaking change to form values and context snapshots by accepting cross-realm plain objects as structured form data, treating objects with custom tags as opaque, and using `@winglet/common-utils`'s `equals` for context comparison. An ordinary object created in another realm, such as an iframe, supplies its own keys to a form and is copied as data. Previously the engine treated it as an opaque value and kept its reference. Objects immediately below a null-prototype ancestor also qualify as plain. An object whose `Symbol.toStringTag` changes its tag away from `[object Object]` is now opaque. Previously a tagged object literal supplied its keys to the form. The engine now keeps it by reference.

For a form field that accepts object values:

```js
// iframe is an existing same-origin frame.
const foreign = new iframe.contentWindow.Object();
foreign.city = 'Seoul';
const tagged = { city: 'Seoul', [Symbol.toStringTag]: 'Address' };

// Before: foreign stayed by reference, and tagged supplied the city key.
// After: foreign supplies the city key, and tagged stays by reference.

// Before upgrading, a tagged address could supply nested fields.
const before = { defaultValue: { address: tagged } };

// After upgrading, pass the address fields as ordinary data.
const after = { defaultValue: { address: { city: tagged.city } } };
```

The `context` supplied to `Form` or `FormProvider` now uses `@winglet/common-utils`'s `equals` to decide whether to reuse the previous context reference. Two calls to `makeContextBefore` used to share a snapshot. They now publish separate snapshots because the nested tagged objects have distinct references. Use `makeContextAfter` to retain the snapshot across equivalent updates. Passing successive contexts with equal ordinary data still reuses the first snapshot.

```ts
// Before upgrading, fresh tagged objects could share a snapshot by content.
const makeContextBefore = () => ({
  address: { city: 'Seoul', [Symbol.toStringTag]: 'Address' },
});

// After upgrading, reuse the tagged object while its content stays the same.
const address = { city: 'Seoul', [Symbol.toStringTag]: 'Address' };
const makeContextAfter = () => ({ address });
```
