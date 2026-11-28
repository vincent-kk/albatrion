---
'@canard/schema-form': patch
---

The form now hides field issues from an unselected `oneOf` or `anyOf` branch only when it can tell that the schema that raised the issue applies at that field solely through unselected branches. This also works through recursive definitions, reference chains and separately compiled references when the issue's location is unambiguous.

Unselected-branch issues stay visible when the location fits both a selected and an unselected branch, or when the same definition is also reached by a `$ref` under a keyword the form does not bind (`if`, `not`, `patternProperties`, `additionalProperties`, `contains`, `propertyNames`, `dependentSchemas`, `dependencies`, `unevaluatedProperties`, `unevaluatedItems`) or by a resolvable `$ref` outside the form's walk through schema keywords. The form keeps unselected-branch issues throughout a document containing a string `$dynamicRef` or `$recursiveRef`, an unregistered embedded `$id` (or draft-04 `id`), or an embedded resource when the form cannot determine a schema reference's enclosing resource. A `$schema` value in data does not change which identifier keyword the form checks. The same policy applies when the form encounters a reference through schema keywords and the reference cannot be resolved or is a `#` pointer with an empty last token.

If a keyword you register on your validator applies another definition in the same document and an unselected branch references that definition at the same field, an issue raised through the keyword can be hidden. `validate()`, `getErrors()`, the validity verdict and the emitted value are unaffected by field filtering.
