---
"@canard/schema-form": patch
---

References inside embedded resources under extension keys now bind to the resource’s own target. A URI reference to an embedded resource under those keys now builds the form.

The form treats copies of a resource with equal content as one identifier. It reports `UNKNOWN_JSON_SCHEMA` with both locations when a followed reference uses a resource URI shared by objects with different content as its scope or target. If no followed reference uses that identifier, the form builds and keeps issues from unselected branches visible. It also refuses an empty `$ref`, or a followed reference written under, pointing at, or passing through an identifier in instance data or a schema map envelope. The document root keeps its identifier if an embedded object declares the same URI. The form treats the embedded identifier as unread.

The root dialect selects the identifier key throughout the document. The form reads `id` for draft-04 roots and `$id` otherwise, so nested declarations from other draft families bind to the targets validators apply. When a resource URI cannot be found, the error names the identifier key the root dialect reads. A custom AJV 6 instance configured with `schemaId: 'auto'` can apply another target because it reads both keys and the form cannot see that option.

Field issues from unselected branches stay visible when a reference pointer passes through an intermediate object with a `$ref`, since AJV 6 can follow that intermediate reference. Documents with dynamic or recursive references, unregistered identifiers such as those inside instance data, or references that the form cannot reliably resolve still keep unselected-branch issues visible.
