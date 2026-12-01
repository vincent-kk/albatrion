---
"@canard/schema-form": patch
---

An `injectTo` write can update a declared field that stays inactive, including a nested property or a member of a virtual group. Inspect the retained value through `inactiveValues` and read it when the field re-enters. When a field starts active and finishes the update inactive, its `unsetOnInactive` or `inactiveValue` policy applies. If the field appears only temporarily during the update and finishes inactive, a transient automatic write does not replace its caller-supplied or previously retained value.

An injection applied after a gate closes can replace the exit policy's result at the field it names, including after a gate-closing member of `node.batch()`. In one write that both closes the gate and triggers the injection, the exit policy applies to the injected value. It can replace an already inactive field's caller-supplied retained value in the same batch or a later update. An injection can name the field directly, through a whole parent object or array, or through a virtual group. Omitting an already inactive child from a parent injection keeps its retained value. This also means an injection can supply a retained value for a newly grown array position that never becomes active.

A live parent's `controls.derived` can also update a descendant's retained value when its result supplies that descendant, including after the descendant's gate closes in a batch. A field's own formula runs only while that field is active.

If a rule writes a value and closes its gate in the same step, the write reaches the live field and the exit policy then applies. The default exit policy can retain the named value, including one supplied through a whole parent or virtual group. Among concurrent rules that name the same field, the higher-ranked rule supplies the overlapping value. A later rule can replace it. When an earlier rule omits a live field and a later rule names it before exit, the default exit policy retains the later value.

If a rule reopens the field within one write, the cancelled exit runs no policy and a value named for the field becomes live. A direct write to the revived field leaves unnamed siblings alone. If the field leaves again in that write, the final exit applies its policy. If that exit is also cancelled, the declarative value remains live. When a parent reopens and a later whole write names one of its inactive fields, that field retains the later value.

A pending declarative write to a leaving field is discarded when its array item is removed, even if a new item occupies the same index during the update.
