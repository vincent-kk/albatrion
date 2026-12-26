---
"@canard/schema-form": patch
---

When the initial data activates two branches that give one property different types (for example two `allOf` entries gated by `controls.active`), the Form now renders its fields in a degraded state and reports `FormErrorCode.SharedNodeConflict` to `onError` once with `origin: 'load'`. In 0.16 two branches could not declare one property with different types at all: the schema failed to build, the Form's error boundary replaced the form with "An unexpected error has occurred", and the ref stayed `null`.

A field whose active declarations share no type has no value: `node.value` is `undefined`, the field is absent from the form's value, and it shows no children, whichever declaration comes first. The form keeps the value the field held, so `node.isMisfit` is `true` and `FormWarningCode.Misfit` is reported once with it. `node.source` shows the kept value, except the parts of an object that belong to its declared children. The value is read again when the conflict ends. Writing `undefined` to the field clears it.

The mount now behaves like a `reset()` that meets the same conflict: `formRef.current.node.diagnostics` is `degraded` with cause `sharedConflict`, the `errors` prop is applied, and `submit()` rejects with `FormErrorCode.SubmitWhileDegraded` until a later input ends without a failure. A write to an unrelated field is such an input even while the declarations still conflict: the form becomes `stable` and `submit()` sends a value without the conflicting field. To keep such a value from being sent, check `isMisfit` of the field before you submit. To end the conflict, write the values its conditions read, or pass a corrected `defaultValue` or `jsonSchema` and call `formRef.current.reset()`. A schema whose declarations conflict regardless of the data still fails to build and shows the load fallback.

On a list whose active declarations conflict, `pop` and `remove` throw `FormErrorCode.SharedNodeConflict`, as `push`, `insert` and `clear` do. The edit is still applied, but the thrown error replaces the return value, so read the item from `node.source` first if you need the removed value.
