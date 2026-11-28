---
"@canard/schema-form": patch
---

References inside embedded resources under extension keys now bind to the resource’s own target. A URI reference to an embedded resource under those keys now builds the form.

Field issues from unselected branches stay visible when a reference pointer passes through an intermediate object with a `$ref`, since AJV 6 can follow that intermediate reference. Documents with dynamic or recursive references, unregistered identifiers such as those inside instance data, or references that the form cannot reliably resolve still keep unselected-branch issues visible.
