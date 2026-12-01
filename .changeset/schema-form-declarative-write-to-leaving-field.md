---
"@canard/schema-form": patch
---

An `injectTo` write can update a declared field that stays inactive, including a nested property or a member of a virtual group. Inspect the retained value through `inactiveValues` and read it when the field re-enters. When a field starts active and finishes the update inactive, its `unsetOnInactive` or `inactiveValue` policy applies. If the field appears only temporarily during the update and finishes inactive, a transient automatic write does not replace its caller-supplied or previously retained value.
